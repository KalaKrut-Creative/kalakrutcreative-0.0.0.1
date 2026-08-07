
const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client'); // DEFINITIVE FIX: Use a local, reliable Prisma Client instance.
const { requireAuth, requireRole } = require('../middleware.js');
const notificationService = require('../services/notificationService.js');
const { Storage } = require('@google-cloud/storage');

const prismaClient = new PrismaClient(); // DEFINITIVE FIX: Instantiate the client directly.
const storage = new Storage();
const bucketName = 'kalakrut-marketplace-contents';

async function generateSignedUrls(items) {
    const signedUrlPromises = items.map(async (item) => {
        if (item.image && !(item.image.startsWith('http'))) {
            try {
                const [signedUrl] = await storage.bucket(bucketName).file(item.image).getSignedUrl({
                    version: 'v4', action: 'read', expires: Date.now() + 15 * 60 * 1000, // 15 minutes
                });
                item.imageUrl = signedUrl;
            } catch (error) {
                console.error(`Failed to generate signed URL for ${item.image}:`, error);
                item.imageUrl = null;
            }
        } else {
            item.imageUrl = item.image;
        }
        return item;
    });
    return Promise.all(signedUrlPromises);
}

router.post('/upload', requireAuth, async (req, res) => {
  const { image } = req.body;
  if (!image || !image.startsWith('data:image')) {
    return res.status(400).json({ error: 'Invalid image data format.' });
  }
  try {
    const { v4: uuidv4 } = await import('uuid');
    const base64EncodedString = image.split(';base64,').pop();
    const imageBuffer = Buffer.from(base64EncodedString, 'base64');
    const fileExtension = image.substring('data:image/'.length, image.indexOf(';base64'));
    const uniqueFilename = `${uuidv4()}.${fileExtension || 'jpg'}`;
    const file = storage.bucket(bucketName).file(`marketplace/${uniqueFilename}`);
    await file.save(imageBuffer, { metadata: { contentType: `image/${fileExtension}` } });
    res.status(200).json({ objectName: file.name });
  } catch (error) {
    console.error('Error uploading image to GCS:', error);
    res.status(500).json({ error: 'Failed to upload image.' });
  }
});

router.get('/', async (_req, res) => {
  try {
    let items = await prismaClient.marketplaceItem.findMany({
      include: { seller: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(await generateSignedUrls(items));
  } catch (error) {
    console.error('Failed to fetch marketplace items:', error);
    res.status(500).json({ error: 'Failed to fetch marketplace items' });
  }
});

router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    let item = await prismaClient.marketplaceItem.findUnique({
      where: { id },
      include: { seller: { select: { id: true, name: true, avatar: true } } },
    });
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    res.json((await generateSignedUrls([item]))[0]);
  } catch (error) {
    console.error(`Failed to fetch item ${id}:`, error);
    res.status(500).json({ error: 'Failed to fetch item.' });
  }
});

router.post('/', requireAuth, async (req, res) => {
  const { title, description, price, currency = 'USD', type, image, quantity } = req.body;
  if (!title || !price || !type || !image) { 
    return res.status(400).json({ error: 'Title, price, type, and image object name are required.' });
  }
  try {
    const item = await prismaClient.marketplaceItem.create({
      data: {
        title, description, image,
        price: Number(price),
        quantity: Number(quantity) || 1,
        currency, type, 
        sellerId: req.user.id,
      },
      include: { seller: true },
    });
    notificationService.sendMarketplaceItemSubmitted(req.user, item);
    const adminUsers = await prismaClient.user.findMany({ where: { role: { in: ['ADMIN', 'SYSTEM_ADMIN_LIVE'] } } });
    adminUsers.forEach(admin => notificationService.sendMarketplaceItemForApproval(admin, req.user, item));
    res.status(201).json(item);
  } catch (error) {
    console.error('Failed to create marketplace item:', error);
    res.status(500).json({ error: 'Failed to create marketplace item' });
  }
});

router.put('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { title, description, price, currency, type, image, quantity } = req.body;
  try {
    const item = await prismaClient.marketplaceItem.findUnique({ where: { id } });
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    if (item.sellerId !== req.user.id) return res.status(403).json({ error: 'Forbidden: You do not own this item.' });
    const updatedItem = await prismaClient.marketplaceItem.update({
      where: { id },
      data: {
        title, description, currency, type, image,
        price: price ? Number(price) : undefined,
        quantity: quantity ? Number(quantity) : undefined,
        status: 'PENDING',
      },
      include: { seller: true },
    });
    res.json(updatedItem);
  } catch (error) {
    console.error(`Failed to update item ${id}:`, error);
    res.status(500).json({ error: 'Failed to update item' });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const item = await prismaClient.marketplaceItem.findUnique({ where: { id } });
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    const isAdmin = ['ADMIN', 'SYSTEM_ADMIN_LIVE'].includes(req.user.role);
    if (item.sellerId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (item.image && !(item.image.startsWith('http'))) {
        try { await storage.bucket(bucketName).file(item.image).delete(); } catch (error) {
            console.error(`Failed to delete GCS object ${item.image}:`, error); 
        }
    }
    await prismaClient.marketplaceItem.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete item' });
  }
});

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
    res.status(500).json({ error: 'Failed to approve item' });
  }
});

router.post('/:itemId/reject', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
  const { itemId } = req.params;
  const { rejectionReason } = req.body;
  if (!rejectionReason) return res.status(400).json({ error: 'Rejection reason required.' });
  try {
    const item = await prismaClient.marketplaceItem.update({
      where: { id: itemId },
      data: { status: 'REJECTED' },
      include: { seller: true },
    });
    notificationService.sendMarketplaceItemRejected(item.seller, item, rejectionReason);
    res.json(item);
  } catch (error) {
    res.status(500).json({ error: 'Failed to reject item' });
  }
});

router.post('/orders', requireAuth, async (req, res) => {
  const { itemId, quantity } = req.body;
  const buyerId = req.user.id;

  if (!itemId || !quantity || quantity <= 0) {
    return res.status(400).json({ error: 'Item ID and a valid quantity are required.' });
  }

  try {
    const result = await prismaClient.$transaction(async (prisma) => {
      const item = await prisma.marketplaceItem.findUnique({
        where: { id: itemId },
        include: { seller: true } 
      });

      if (!item) throw new Error('Item not found.');
      if (item.sellerId === buyerId) throw new Error('You cannot purchase your own item.');
      if (item.status !== 'APPROVED') throw new Error('This item is not currently for sale.');
      if (item.quantity < quantity) throw new Error('Not enough stock available.');

      await prisma.marketplaceItem.update({
        where: { id: itemId },
        data: { quantity: { decrement: quantity } },
      });

      const totalAmount = item.price * quantity;

      const order = await prisma.marketplaceOrder.create({
        data: {
          quantity,
          priceAtPurchase: item.price,
          status: 'PAYMENT_PENDING',
          item: {
            connect: { id: itemId }
          },
          buyer: {
            connect: { id: buyerId }
          },
          transaction: {
            create: {
              amount: totalAmount,
              currency: item.currency,
              description: `Pending purchase of "${item.title}"`,
              type: 'INCOME',
              status: 'PENDING',
              user: {
                connect: { id: buyerId }
              }
            }
          }
        },
        include: {
          transaction: true
        }
      });
      
      return { order, transaction: order.transaction, item };
    });
    
    if (result.item) {
        const signedUrlItems = await generateSignedUrls([result.item]);
        result.item.imageUrl = signedUrlItems[0].imageUrl;
    }
    
    res.status(201).json(result);
  } catch (error) {
    console.error('Order creation failed:', error);
    res.status(400).json({ error: error.message || 'Failed to create order.' });
  }
});

router.get('/orders/my-purchases', requireAuth, async (req, res) => {
  try {
    let orders = await prismaClient.marketplaceOrder.findMany({
      where: { buyerId: req.user.id },
      include: { item: { include: { seller: { select: { name: true, id: true } } } }, transaction: true },
      orderBy: { createdAt: 'desc' },
    });
    const items = orders.map(order => order.item).filter(Boolean);
    const signedUrlItemMap = new Map((await generateSignedUrls(items)).map(item => [item.id, item]));
    orders.forEach(order => {
        if (order.item) order.item = signedUrlItemMap.get(order.item.id);
    });
    res.json(orders);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch your purchases.' });
  }
});

router.get('/orders/my-sales', requireAuth, async (req, res) => {
  try {
    let orders = await prismaClient.marketplaceOrder.findMany({
      where: { item: { sellerId: req.user.id } },
      include: { item: true, buyer: { select: { name: true, id: true } }, transaction: true },
      orderBy: { createdAt: 'desc' },
    });
    const items = orders.map(order => order.item).filter(Boolean);
    const signedUrlItemMap = new Map((await generateSignedUrls(items)).map(item => [item.id, item]));
     orders.forEach(order => {
        if (order.item) order.item = signedUrlItemMap.get(order.item.id);
    });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch your sales.' });
  }
});

router.get('/orders/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    let order = await prismaClient.marketplaceOrder.findUnique({
      where: { id },
      include: { item: { include: { seller: true } }, buyer: true, transaction: true },
    });
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.buyerId !== req.user.id && order.item.sellerId !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if(order.item) {
        [order.item] = await generateSignedUrls([order.item]);
    }
    res.json(order);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch order.' });
  }
});

module.exports = router;
