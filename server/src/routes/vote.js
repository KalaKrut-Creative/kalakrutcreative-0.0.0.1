const express = require('express');
const { getPrisma } = require('../db.js');
const { requireAuth } = require('../middleware.js'); // Import the requireAuth middleware

const router = express.Router();
const prismaClient = getPrisma();

// Get all votes
router.get('/', async (req, res) => {
  try {
    const votes = await prismaClient.vote.findMany({
      include: { proposal: true, voter: true },
    });
    res.json(votes);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch votes' });
  }
});

// Get a single vote by ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const vote = await prismaClient.vote.findUnique({
      where: { id },
      include: { proposal: true, voter: true },
    });
    if (vote) {
      res.json(vote);
    } else {
      res.status(404).json({ error: 'Vote not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch vote' });
  }
});

// Create a new vote - PROTECTED
router.post('/', requireAuth, async (req, res) => {
  const { proposalId, choice } = req.body; // Remove voterId and votingPower from body
  
  // TODO: Implement server-side logic to calculate votingPower based on user's role or token holdings
  const votingPower = 1; // Placeholder value

  try {
    // Check if the user has already voted on this proposal
    const existingVote = await prismaClient.vote.findFirst({
        where: {
            proposalId,
            voterId: req.user.id,
        },
    });

    if (existingVote) {
        return res.status(409).json({ error: 'You have already voted on this proposal.' });
    }

    const newVote = await prismaClient.vote.create({
      data: {
        proposalId,
        voterId: req.user.id, // Use the logged-in user's ID
        choice,
        votingPower, // Use server-calculated voting power
      },
      include: { proposal: true, voter: true },
    });
    res.status(201).json(newVote);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create vote' });
  }
});

// This model does not have any updatable fields, so we do not include a PUT route.

// Delete a vote - PROTECTED
router.delete('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const voteToDelete = await prismaClient.vote.findUnique({ where: { id } });
    if (!voteToDelete) {
        return res.status(404).json({ error: 'Vote not found' });
    }
    // Authorization check: ensure the user owns the vote they are trying to delete.
    if (voteToDelete.voterId !== req.user.id) {
        return res.status(403).json({ error: 'Forbidden: You cannot delete another user\'s vote.' });
    }

    await prismaClient.vote.delete({
      where: { id },
    });
    res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') {
      // This is now handled by the explicit check above, but kept as a fallback.
      return res.status(404).json({ error: 'Vote not found' });
    }
    res.status(500).json({ error: 'Failed to delete vote' });
  }
});

module.exports = router;
