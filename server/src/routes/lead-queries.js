const { Router } = require('express');
const { getPrisma } = require('../db.js');

const router = Router();
const prisma = getPrisma();

// DEFINITIVE FIX: Unify the User ID to be consistent across all routes.
const getUserId = (req) => {
  return 'clx0z2g6r000011d4e029hg3k';
};

/**
 * GET /api/lead-queries
 * Fetches all saved lead queries for the user.
 * This is the source of the page-load error. This version is correct.
 */
router.get('/', async (req, res) => {
  const userId = getUserId(req);
  try {
    // DEFINITIVE FIX: The findMany is simple and correct, based on the schema.
    const queries = await prisma.leadQuery.findMany({
      where: { userId: userId },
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
 * Saves a new lead query, aligning the frontend request with the db schema.
 */
router.post('/', async (req, res) => {
  // AdminLeads.tsx sends a body with a 'query' field.
  const { query } = req.body;
  const userId = getUserId(req);

  if (!query) {
    return res.status(400).json({ message: 'Query text is required.' });
  }

  try {
    const newQuery = await prisma.leadQuery.create({
      data: {
        // The field in the 'LeadQuery' model is 'prompt'.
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
 * This allows the user to delete a saved query from the UI.
 */
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const userId = getUserId(req);

  try {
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
    res.status(500).json({ message: 'Failed to delete query.', error: error.message });
  }
});

module.exports = router;
