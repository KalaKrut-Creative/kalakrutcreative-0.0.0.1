const express = require('express');
const router = express.Router();
const { getPrisma } = require('../db.js');
const notificationService = require('../services/notificationService.js');

const prismaClient = getPrisma();

router.get('/', async (_req, res) => {
  try {
    const items = await prismaClient.marketplaceItem.findMany({
      include: { seller: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(items);
  } catch (error) {
    console.error('Failed to fetch marketplace items:', error);
    res.status(500).json({ error: 'Failed to fetch marketplace items' });
  }
});

router.post('/', async (req, res) => {
  const { title, description, price, currency = 'USD', type, image, sellerId } = req.body;
  if (!title || !price || !type || !sellerId) {
    return res.status(400).json({ error: 'title, price, type and sellerId are required.' });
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
        sellerId,
      },
      include: { seller: true },
    });

    // --- Send Notifications ---
    const seller = item.seller;
    // 1. Notify the seller
    notificationService.sendMarketplaceItemSubmitted(seller, item);

    // 2. Notify an admin
    const adminUser = await prismaClient.user.findFirst({ where: { role: 'ADMIN' } });
    notificationService.sendMarketplaceItemForApproval(adminUser, seller, item);
    // ---

    res.status(201).json(item);
  } catch (error) {
    console.error('Failed to create marketplace item:', error);
    res.status(500).json({ error: 'Failed to create marketplace item' });
  }
});

router.post('/:itemId/approve', async (req, res) => {
  const { itemId } = req.params;
  const { reviewerId } = req.body;

  try {
    const reviewer = await prismaClient.user.findUnique({ where: { id: reviewerId } });
    if (!reviewer || reviewer.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Only admins can approve items.' });
    }

    const item = await prismaClient.marketplaceItem.update({
      where: { id: itemId },
      data: { status: 'APPROVED' },
      include: { seller: true },
    });

    // --- Send Notification ---
    notificationService.sendMarketplaceItemApproved(item.seller, item);
    // ---

    res.json(item);
  } catch (error) {
    console.error('Failed to approve marketplace item:', error);
    res.status(500).json({ error: 'Failed to approve marketplace item' });
  }
});

router.post('/:itemId/reject', async (req, res) => {
  const { itemId } = req.params;
  const { reviewerId, rejectionReason } = req.body;

  try {
    const reviewer = await prismaClient.user.findUnique({ where: { id: reviewerId } });
    if (!reviewer || reviewer.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Only admins can reject items.' });
    }

    const item = await prismaClient.marketplaceItem.update({
      where: { id: itemId },
      data: { status: 'REJECTED' },
      include: { seller: true },
    });

    // --- Send Notification ---
    notificationService.sendMarketplaceItemRejected(item.seller, item, rejectionReason);
    // ---

    res.json(item);
  } catch (error) {
    console.error('Failed to reject marketplace item:', error);
    res.status(500).json({ error: 'Failed to reject marketplace item' });
  }
});

module.exports = router;
