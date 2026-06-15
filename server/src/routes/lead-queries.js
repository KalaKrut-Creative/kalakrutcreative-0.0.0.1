const { Router } = require('express');
const { getPrisma } = require('../db.js');

const router = Router();
const prisma = getPrisma();

// Hardcoded user for development
const getUserId = (req) => {
  return 'clv0ts89q0000827m5g6e8b2b';
};

/**
 * GET /api/lead-queries
 * Fetches all saved lead queries for the user.
 */
router.get('/', async (req, res) => {
  const userId = getUserId(req);
  try {
    const queries = await prisma.leadQuery.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json(queries);
  } catch (error) {
    console.error('Failed to fetch lead queries:', error);
    res.status(500).json({ message: 'Failed to fetch lead queries.' });
  }
});

/**
 * POST /api/lead-queries
 * Saves a new lead query.
 */
router.post('/', async (req, res) => {
  const { query } = req.body; // Changed from `prompt` to `query`
  const userId = getUserId(req);

  if (!query) {
    return res.status(400).json({ message: 'Query text is required.' });
  }

  try {
    const newQuery = await prisma.leadQuery.create({
      data: {
        prompt: query, // The field in the database is `prompt`
        userId: userId,
      },
    });
    res.status(201).json(newQuery);
  } catch (error) {
    console.error('Error creating lead query:', error);
    res.status(500).json({ message: 'Failed to create lead query.' });
  }
});

/**
 * DELETE /api/lead-queries/:id
 * SURGICAL ADDITION: This route was missing entirely.
 * It allows a user to delete a saved query, fixing the trash button.
 */
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const userId = getUserId(req);

  try {
    // Ensure the query exists and belongs to the user before deleting
    const queryToDelete = await prisma.leadQuery.findFirst({
      where: { id: id, userId: userId },
    });

    if (!queryToDelete) {
      return res.status(404).json({ message: 'Query not found or permission denied.' });
    }

    await prisma.leadQuery.delete({ where: { id: id } });
    res.status(204).send(); // Success, no content

  } catch (error) {
    console.error(`Failed to delete query ${id}:`, error);
    res.status(500).json({ message: 'Failed to delete query.' });
  }
});

module.exports = router;
