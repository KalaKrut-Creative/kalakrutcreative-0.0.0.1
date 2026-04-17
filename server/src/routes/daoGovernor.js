import express from 'express';
import pkg from '../generated/client/index.js';

const { PrismaClient } = pkg;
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

export default router;
