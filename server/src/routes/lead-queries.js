const { Router } = require('express');
const { getPrisma } = require('../db.js');

const router = Router();
const prisma = getPrisma();

// UNIFIED FIX: The local, conflicting getUserContext function has been removed.
// All routes now rely on the global req.user object set by the main authentication middleware.

// ADDITIVE: Define a simple middleware to protect all routes in this file.
const requireAuth = (req, res, next) => {
  if (req.user && req.user.id) {
    return next();
  }
  res.status(401).json({ message: 'Authentication required.' });
};
router.use(requireAuth); // Apply to all routes.

/**
 * GET /api/lead-queries
 * Fetches all saved lead queries for the user.
 */
router.get('/', async (req, res) => {
  // CORRECTED: Use id and role from the globally-provided req.user object.
  const { id: userId, role } = req.user;

  try {
    const whereClause = role === 'ADMIN'
      ? {}
      : { userId: userId };

    const queries = await prisma.leadQuery.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json(queries);
  } catch (error) {
    console.error('Failed to fetch lead queries:', error);
    res.status(500).json({ message: 'Failed to fetch lead queries.', error: error.message });
  }
});

/**
 * POST /api/lead-queries
 * Saves a new lead query.
 */
router.post('/', async (req, res) => {
  const { query } = req.body;
  // CORRECTED: Use the user ID from the globally-provided req.user object.
  const userId = req.user.id;

  if (!query) {
    return res.status(400).json({ message: 'Query text is required.' });
  }

  try {
    const newQuery = await prisma.leadQuery.create({
      data: {
        prompt: query,
        userId: userId,
      },
    });
    res.status(201).json(newQuery);
  } catch (error) {
    console.error('Error creating lead query:', error);
    res.status(500).json({ message: 'Failed to create lead query.', error: error.message });
  }
});

/**
 * DELETE /api/lead-queries/:id
 * Deletes a saved query.
 */
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  // CORRECTED: Use id and role from the globally-provided req.user object.
  const { id: userId, role } = req.user;

  try {
    const whereClause = role === 'ADMIN'
      ? { id: id }
      : { id: id, userId: userId };

    const queryToDelete = await prisma.leadQuery.findFirst({
      where: whereClause,
    });

    if (!queryToDelete) {
      return res.status(404).json({ message: 'Query not found or permission denied.' });
    }

    await prisma.leadQuery.delete({ where: { id: id } });
    res.status(204).send(); // Success, no content

  } catch (error) {
    console.error(`Failed to delete query ${id}:`, error);
    res.status(500).json({ message: 'Failed to delete query.', error: error.message });
  }
});

module.exports = router;
