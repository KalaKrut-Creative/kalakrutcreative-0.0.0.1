const express = require('express');
const router = express.Router();
const { getPrisma } = require('../db.js');

router.get('/', async (_req, res) => {
  try {
    const prismaClient = getPrisma();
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
    const prismaClient = getPrisma();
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
    res.status(201).json(item);
  } catch (error) {
    console.error('Failed to create marketplace item:', error);
    res.status(500).json({ error: 'Failed to create marketplace item' });
  }
});

module.exports = router;
