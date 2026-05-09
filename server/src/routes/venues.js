const express = require('express');
const { getPrisma } = require('../db.js');

const router = express.Router();
const prismaClient = getPrisma();

// Get all venue profiles
router.get('/', async (req, res) => {
  try {
    const venues = await prismaClient.venueProfile.findMany({
      orderBy: {
        venueName: 'asc',
      },
    });
    res.json(venues);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch venues' });
  }
});

module.exports = router;
