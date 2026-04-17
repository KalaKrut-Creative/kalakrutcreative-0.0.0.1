const express = require('express');
const { PrismaClient } = require('../generated/client');

const prisma = new PrismaClient();
const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const governors = await prisma.kalaKrutGovernor.findMany({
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