// This is the authoritative route for managing gigs. The duplicate at src/routes/gig.js has been removed.
const express = require('express');

const router = express.Router();

// Get all gigs
router.get('/', async (req, res) => {
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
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
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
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

// Create a new gig
router.post('/', async (req, res) => {
  const { title, description, date, status, artistId, venueId } = req.body;
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    const newGig = await prismaClient.gig.create({
      data: {
        title,
        description,
        date: new Date(date),
        status,
        artistId,
        venueId,
      },
      include: { artist: true, venue: true },
    });
    res.status(201).json(newGig);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create gig' });
  }
});

// Update a gig
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { title, description, date, status, artistId, venueId } = req.body;
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    const updatedGig = await prismaClient.gig.update({
      where: { id },
      data: {
        title,
        description,
        date: new Date(date),
        status,
        artistId,
        venueId,
      },
      include: { artist: true, venue: true },
    });
    res.json(updatedGig);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Gig not found' });
    }
    res.status(500).json({ error: 'Failed to update gig' });
  }
});

// Delete a gig
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    await prismaClient.gig.delete({
      where: { id },
    });
    res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Gig not found' });
    }
    res.status(500).json({ error: 'Failed to delete gig' });
  }
});

module.exports = router;
