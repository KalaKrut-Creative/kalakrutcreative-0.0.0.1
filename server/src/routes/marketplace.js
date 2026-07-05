const express = require('express');
const router = express.Router();
const { getPrisma } = require('../db.js');
const { requireAuth, requireRole } = require('../middleware.js');
const notificationService = require('../services/notificationService.js');

const prismaClient = getPrisma();

// Reading items is a public action, no auth required.
router.get('/', async (_req, res) => {
  try {
    const items = await prismaClient.marketplaceItem.findMany({
      where: { status: 'APPROVED' }, // Only show approved items to the public
      include: { seller: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(items);
  } catch (error) {
    console.error('Failed to fetch marketplace items:', error);
    res.status(500).json({ error: 'Failed to fetch marketplace items' });
  }
});

// SECURED: Creating an item now requires authentication.
// The sellerId is now automatically set to the logged-in user.
router.post('/', requireAuth, async (req, res) => {
  const { title, description, price, currency = 'USD', type, image } = req.body;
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
        sellerId: req.user.id, // Use authenticated user's ID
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
  const { title, description, price, currency, type, image } = req.body;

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
    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }
    
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SYSTEM_ADMIN_LIVE';
    if (item.sellerId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden: You do not have permission to delete this item.' });
    }

    await prismaClient.marketplaceItem.delete({ where: { id } });
    res.status(204).send();

  } catch (error) {
    console.error(`Failed to delete item ${id}:`, error);
    res.status(500).json({ error: 'Failed to delete item' });
  }
});

// SECURED: Admin-only route for approving items.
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
    console.error('Failed to approve marketplace item:', error);
    res.status(500).json({ error: 'Failed to approve marketplace item' });
  }
});

// SECURED: Admin-only route for rejecting items.
router.post('/:itemId/reject', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
  const { itemId } = req.params;
  const { rejectionReason } = req.body;

  if (!rejectionReason) {
    return res.status(400).json({ error: 'A rejection reason is required.' });
  }

  try {
    const item = await prismaClient.marketplaceItem.update({
      where: { id: itemId },
      data: { status: 'REJECTED' },
      include: { seller: true },
    });

    notificationService.sendMarketplaceItemRejected(item.seller, item, rejectionReason);
    res.json(item);

  } catch (error) {
    console.error('Failed to reject marketplace item:', error);
    res.status(500).json({ error: 'Failed to reject marketplace item' });
  }
});

module.exports = router;
