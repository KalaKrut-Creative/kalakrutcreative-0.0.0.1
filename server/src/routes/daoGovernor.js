const express = require('express');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    const governors = await prismaClient.kalaKrutGovernor.findMany({
      include: {
        user: true,
      },
    });
    res.json(governors);
  } catch (error) {
    console.error("Failed to fetch DAO governors:", error);
    res.status(500).json({ error: 'Failed to fetch DAO governors' });
  }
});

module.exports = router;