const express = require('express');
const router = express.Router();
const { getPrisma } = require('../db.js');
const { requireAuth, requireRole } = require('../middleware');

const prismaClient = getPrisma();

// Get all threads
router.get('/', async (_req, res) => {
  try {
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

// Create a new thread - PROTECTED
router.post('/', requireAuth, async (req, res) => {
  // authorId is now taken from the authenticated user, not the body
  const { title, category, content } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: 'title and content are required.' });
  }

  try {
    const thread = await prismaClient.forumThread.create({
      data: {
        title,
        category: category || 'General',
        content,
        authorId: req.user.id, // Securely assign to the logged-in user
      },
      include: { author: true },
    });
    res.status(201).json(thread);
  } catch (error) {
    console.error('Failed to create forum thread:', error);
    res.status(500).json({ error: 'Failed to create forum thread' });
  }
});

// Delete a thread - PROTECTED (Author or Admin only)
router.delete('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const threadToDelete = await prismaClient.forumThread.findUnique({ where: { id } });

    if (!threadToDelete) {
      return res.status(404).json({ error: 'Forum thread not found.' });
    }

    // Authorization check: allow author or an ADMIN to delete.
    if (threadToDelete.authorId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden: You do not have permission to delete this thread.' });
    }

    await prismaClient.forumThread.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    console.error('Failed to delete forum thread:', error);
    res.status(500).json({ error: 'Failed to delete forum thread' });
  }
});

module.exports = router;
