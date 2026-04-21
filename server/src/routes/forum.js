const express = require('express');
const router = express.Router();
const { getPrisma } = require('../db.js');

router.get('/', async (_req, res) => {
  try {
    const prismaClient = getPrisma();
    const threads = await prismaClient.forumThread.findMany({
      include: { author: true },
      orderBy: [{ isPinned: 'desc' }, { lastActive: 'desc' }],
    });
    res.json(threads);
  } catch (error) {
    console.error('Failed to fetch forum threads:', error);
    res.status(500).json({ error: 'Failed to fetch forum threads' });
  }
});

router.post('/', async (req, res) => {
  const { title, category, content, authorId } = req.body;
  if (!title || !content || !authorId) {
    return res.status(400).json({ error: 'title, content and authorId are required.' });
  }

  try {
    const prismaClient = getPrisma();
    const thread = await prismaClient.forumThread.create({
      data: {
        title,
        category: category || 'General',
        content,
        authorId,
      },
      include: { author: true },
    });
    res.status(201).json(thread);
  } catch (error) {
    console.error('Failed to create forum thread:', error);
    res.status(500).json({ error: 'Failed to create forum thread' });
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const prismaClient = getPrisma();
    await prismaClient.forumThread.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    console.error('Failed to delete forum thread:', error);
    res.status(500).json({ error: 'Failed to delete forum thread' });
  }
});

module.exports = router;
