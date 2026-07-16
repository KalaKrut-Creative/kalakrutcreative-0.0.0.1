const express = require('express');
const router = express.Router();
const { getPrisma } = require('../db.js');
const { requireAuth, requireRole } = require('../middleware');

const prismaClient = getPrisma();

// Get all threads
router.get('/', async (_req, res) => {
  try {
    const threads = await prismaClient.forumThread.findMany({
      include: { author: { select: { id: true, name: true, avatar: true } } },
      orderBy: [{ isPinned: 'desc' }, { lastActive: 'desc' }],
    });
    res.json(threads);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch forum threads' });
  }
});

// Get a single thread by ID and its replies
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const thread = await prismaClient.$transaction(async (prisma) => {
      const threadData = await prisma.forumThread.findUnique({
        where: { id },
        include: {
          author: { select: { id: true, name: true, avatar: true } },
          forumReplies: {
            include: { author: { select: { id: true, name: true, avatar: true } } },
            orderBy: { createdAt: 'asc' },
          },
        },
      });
      if (threadData) {
        await prisma.forumThread.update({ where: { id }, data: { views: { increment: 1 } } });
      }
      return threadData;
    });

    if (!thread) {
      return res.status(404).json({ error: 'Forum thread not found.' });
    }
    res.json(thread);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch forum thread.' });
  }
});

// Create a new thread
router.post('/', requireAuth, async (req, res) => {
  const { title, category, content } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: 'title and content are required.' });
  }
  try {
    const thread = await prismaClient.forumThread.create({
      data: { title, category: category || 'General', content, authorId: req.user.id },
      include: { author: true },
    });
    res.status(201).json(thread);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create forum thread' });
  }
});

// Edit a thread
router.put('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { title, content, category } = req.body;
  try {
    const threadToUpdate = await prismaClient.forumThread.findUnique({ where: { id } });
    if (threadToUpdate.authorId !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const updatedThread = await prismaClient.forumThread.update({
      where: { id },
      data: { title, content, category, isEdited: true },
    });
    res.json(updatedThread);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update thread' });
  }
});

// Delete a thread
router.delete('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const threadToDelete = await prismaClient.forumThread.findUnique({ where: { id } });
    if (!threadToDelete) return res.status(404).json({ error: 'Not found' });

    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SYSTEM_ADMIN_LIVE';
    if (threadToDelete.authorId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await prismaClient.forumThread.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete thread' });
  }
});

// --- Reply Routes ---

// Get replies for a specific thread
router.get('/:threadId/replies', async (req, res) => {
  const { threadId } = req.params;
  try {
    const replies = await prismaClient.forumReply.findMany({
      where: { threadId },
      include: { author: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: 'asc' },
    });
    res.json(replies);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch replies' });
  }
});

// Post a reply to a thread
router.post('/:threadId/replies', requireAuth, async (req, res) => {
  const { threadId } = req.params;
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: 'Content is required' });

  try {
    const result = await prismaClient.$transaction(async (prisma) => {
      const thread = await prisma.forumThread.findUnique({ where: { id: threadId } });
      if (thread.isLocked) throw new Error('ThreadIsLocked');

      const newReply = await prisma.forumReply.create({
        data: { content, threadId, authorId: req.user.id },
        include: { author: { select: { id: true, name: true, avatar: true } } },
      });

      await prisma.forumThread.update({
        where: { id: threadId },
        data: { replies: { increment: 1 }, lastActive: new Date() },
      });

      return newReply;
    });
    res.status(201).json(result);
  } catch (error) {
    if (error.message === 'ThreadIsLocked') {
      return res.status(403).json({ error: 'This thread is locked and does not allow new replies.' });
    }
    res.status(500).json({ error: 'Failed to post reply' });
  }
});

// Edit a reply
router.put('/replies/:replyId', requireAuth, async (req, res) => {
  const { replyId } = req.params;
  const { content } = req.body;
  try {
    const replyToUpdate = await prismaClient.forumReply.findUnique({ where: { id: replyId } });
    if (replyToUpdate.authorId !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const updatedReply = await prismaClient.forumReply.update({
      where: { id: replyId },
      data: { content, isEdited: true },
    });
    res.json(updatedReply);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update reply' });
  }
});

// Delete a reply
router.delete('/replies/:replyId', requireAuth, async (req, res) => {
  const { replyId } = req.params;
  try {
    const replyToDelete = await prismaClient.forumReply.findUnique({ where: { id: replyId } });
    if (!replyToDelete) return res.status(404).json({ error: 'Not found' });

    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SYSTEM_ADMIN_LIVE';
    if (replyToDelete.authorId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await prismaClient.$transaction(async (prisma) => {
      await prisma.forumReply.delete({ where: { id: replyId } });
      await prisma.forumThread.update({
        where: { id: replyToDelete.threadId },
        data: { replies: { decrement: 1 } },
      });
    });
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete reply' });
  }
});

// --- Moderation Routes ---

const togglePin = async (threadId, pin, res) => {
  try {
    const updatedThread = await prismaClient.forumThread.update({
      where: { id: threadId },
      data: { isPinned: pin },
    });
    res.json(updatedThread);
  } catch (error) {
    res.status(500).json({ error: `Failed to ${pin ? 'pin' : 'unpin'} thread` });
  }
}

const toggleLock = async (threadId, lock, res) => {
  try {
    const updatedThread = await prismaClient.forumThread.update({
      where: { id: threadId },
      data: { isLocked: lock },
    });
    res.json(updatedThread);
  } catch (error) {
    res.status(500).json({ error: `Failed to ${lock ? 'lock' : 'unlock'} thread` });
  }
}

router.post('/:id/pin', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), (req, res) => togglePin(req.params.id, true, res));
router.post('/:id/unpin', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), (req, res) => togglePin(req.params.id, false, res));
router.post('/:id/lock', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), (req, res) => toggleLock(req.params.id, true, res));
router.post('/:id/unlock', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), (req, res) => toggleLock(req.params.id, false, res));

module.exports = router;
