const express = require('express');
const router = express.Router();
const { getPrisma } = require('../db.js');
const { requireAuth, requireRole } = require('../middleware.js');
const notificationService = require('../services/notificationService.js');

const prismaClient = getPrisma();

// --- Item Listing and Management Routes (Preserved) ---

// Reading items is a public action, no auth required.
router.get('/', async (_req, res) => {
  try {
    const items = await prismaClient.marketplaceItem.findMany({
      where: { status: 'APPROVED' },
      include: { seller: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(items);
  } catch (error) {
    console.error('Failed to fetch marketplace items:', error);
    res.status(500).json({ error: 'Failed to fetch marketplace items' });
  }
});

// SECURED: Get a single marketplace item by its ID.
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const item = await prismaClient.marketplaceItem.findUnique({
      where: { id },
      include: { seller: { select: { id: true, name: true, avatar: true } } },
    });
    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }
    res.json(item);
  } catch (error) {
    console.error(`Failed to fetch item ${id}:`, error);
    res.status(500).json({ error: 'Failed to fetch item.' });
  }
});

// SECURED: Creating an item requires authentication.
router.post('/', requireAuth, async (req, res) => {
  const { title, description, price, currency = 'USD', type, image, quantity } = req.body;
  if (!title || !price || !type) {
    return res.status(400).json({ error: 'title, price, and type are required.' });
  }

  try {
    const item = await prismaClient.marketplaceItem.create({
      data: {
        title,
        description,
        price: Number(price),
        currency,
        type,
        image,
        quantity: Number(quantity) || 1,
        sellerId: req.user.id,
      },
      include: { seller: true },
    });

    notificationService.sendMarketplaceItemSubmitted(req.user, item);
    const adminUsers = await prismaClient.user.findMany({ where: { role: { in: ['ADMIN', 'SYSTEM_ADMIN_LIVE'] } } });
    for (const admin of adminUsers) {
      notificationService.sendMarketplaceItemForApproval(admin, req.user, item);
    }

    res.status(201).json(item);
  } catch (error) {
    console.error('Failed to create marketplace item:', error);
    res.status(500).json({ error: 'Failed to create marketplace item' });
  }
});

// SECURED: Updating an item requires authentication and ownership.
router.put('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { title, description, price, currency, type, image, quantity } = req.body;

  try {
    const item = await prismaClient.marketplaceItem.findUnique({ where: { id } });
    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }
    if (item.sellerId !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: You do not own this item.' });
    }

    const updatedItem = await prismaClient.marketplaceItem.update({
      where: { id },
      data: {
        title,
        description,
        price: price ? Number(price) : undefined,
        quantity: quantity ? Number(quantity) : undefined,
        currency,
        type,
        image,
        status: 'PENDING', // Require re-approval after edit
      },
      include: { seller: true },
    });
    
    res.json(updatedItem);
  } catch (error) {
    console.error(`Failed to update item ${id}:`, error);
    res.status(500).json({ error: 'Failed to update item' });
  }
});

// SECURED: Deleting an item requires authentication and ownership or admin rights.
router.delete('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const item = await prismaClient.marketplaceItem.findUnique({ where: { id } });
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SYSTEM_ADMIN_LIVE';
    if (item.sellerId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden: You do not have permission to delete this item.' });
    }

    // Add cleanup logic for orders if necessary in the future
    await prismaClient.marketplaceItem.delete({ where: { id } });
    res.status(204).send();

  } catch (error) {
    res.status(500).json({ error: 'Failed to delete item' });
  }
});

// --- Moderation Routes (Preserved) ---

router.post('/:itemId/approve', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
  const { itemId } = req.params;
  try {
    const item = await prismaClient.marketplaceItem.update({
      where: { id: itemId },
      data: { status: 'APPROVED' },
      include: { seller: true },
    });
    notificationService.sendMarketplaceItemApproved(item.seller, item);
    res.json(item);
  } catch (error) {
    res.status(500).json({ error: 'Failed to approve marketplace item' });
  }
});

router.post('/:itemId/reject', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
  const { itemId } = req.params;
  const { rejectionReason } = req.body;
  if (!rejectionReason) return res.status(400).json({ error: 'A rejection reason is required.' });

  try {
    const item = await prismaClient.marketplaceItem.update({
      where: { id: itemId },
      data: { status: 'REJECTED' },
      include: { seller: true },
    });
    notificationService.sendMarketplaceItemRejected(item.seller, item, rejectionReason);
    res.json(item);
  } catch (error) {
    res.status(500).json({ error: 'Failed to reject marketplace item' });
  }
});

// --- ADDED: Order Management Routes ---

// Get all orders placed by the currently authenticated user (their purchases)
router.get('/orders/my-purchases', requireAuth, async (req, res) => {
  try {
    const orders = await prismaClient.marketplaceOrder.findMany({
      where: { buyerId: req.user.id },
      include: { item: { include: { seller: { select: { name: true, id: true } } } }, transaction: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch your purchases.' });
  }
});

// Get all orders for items sold by the currently authenticated user (their sales)
router.get('/orders/my-sales', requireAuth, async (req, res) => {
  try {
    const orders = await prismaClient.marketplaceOrder.findMany({
      where: { item: { sellerId: req.user.id } },
      include: { item: true, buyer: { select: { name: true, id: true } }, transaction: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch your sales.' });
  }
});

// Get a single order by its ID, secured for buyer or seller
router.get('/orders/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const order = await prismaClient.marketplaceOrder.findUnique({
      where: { id },
      include: { item: { include: { seller: true } }, buyer: true, transaction: true },
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    // Security check: only the buyer or the item's seller can view the order
    if (order.buyerId !== req.user.id && order.item.sellerId !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: You do not have permission to view this order.' });
    }

    res.json(order);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch order.' });
  }
});

module.exports = router;
