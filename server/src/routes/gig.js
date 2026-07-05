// This is the authoritative route for managing gigs.
const express = require('express');
const { getPrisma } = require('../db.js');
const { requireAuth } = require('../middleware'); // Import auth middleware

const router = express.Router();
const prismaClient = getPrisma();

// Get all gigs
router.get('/', async (req, res) => {
  try {
    const gigs = await prismaClient.gig.findMany({
      include: { artist: true, venue: true },
    });
    res.json(gigs);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch gigs' });
  }
});

// Get a single gig by ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const gig = await prismaClient.gig.findUnique({
      where: { id },
      include: { artist: true, venue: true },
    });
    if (gig) {
      res.json(gig);
    } else {
      res.status(404).json({ error: 'Gig not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch gig' });
  }
});

// Create a new gig - PROTECTED
router.post('/', requireAuth, async (req, res) => {
  // artistId is now derived from the authenticated user
  const { title, description, date, status, venueId } = req.body;
  try {
    const newGig = await prismaClient.gig.create({
      data: {
        title,
        description,
        date: new Date(date),
        status,
        artistId: req.user.id, // Securely assign to the logged-in user (artist)
        venueId,
      },
      include: { artist: true, venue: true },
    });
    res.status(201).json(newGig);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create gig' });
  }
});

// Update a gig - PROTECTED
router.put('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  // artistId cannot be changed via this route.
  const { title, description, date, status, venueId } = req.body;
  try {
    const gigToUpdate = await prismaClient.gig.findUnique({ where: { id } });

    if (!gigToUpdate) {
        return res.status(404).json({ error: 'Gig not found' });
    }

    // Authorization: Only the artist or an admin can update the gig.
    if (gigToUpdate.artistId !== req.user.id && req.user.role !== 'ADMIN') {
        return res.status(403).json({ error: 'Forbidden: You do not have permission to update this gig.' });
    }

    const updatedGig = await prismaClient.gig.update({
      where: { id },
      data: {
        title,
        description,
        date: new Date(date),
        status,
        venueId,
      },
      include: { artist: true, venue: true },
    });
    res.json(updatedGig);
  } catch (error) {
    if (error.code === 'P2025') {
      // Fallback, but the check above should handle it.
      return res.status(404).json({ error: 'Gig not found' });
    }
    res.status(500).json({ error: 'Failed to update gig' });
  }
});

// Delete a gig - PROTECTED
router.delete('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const gigToDelete = await prismaClient.gig.findUnique({ where: { id } });

    if (!gigToDelete) {
        return res.status(404).json({ error: 'Gig not found.' });
    }

    // Authorization: Only the artist or an admin can delete the gig.
    if (gigToDelete.artistId !== req.user.id && req.user.role !== 'ADMIN') {
        return res.status(403).json({ error: 'Forbidden: You do not have permission to delete this gig.' });
    }

    await prismaClient.gig.delete({
      where: { id },
    });
    res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') {
       // Fallback, but the check above should handle it.
      return res.status(404).json({ error: 'Gig not found' });
    }
    res.status(500).json({ error: 'Failed to delete gig' });
  }
});

module.exports = router;
