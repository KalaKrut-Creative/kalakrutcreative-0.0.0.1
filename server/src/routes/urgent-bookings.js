const express = require('express');
const router = express.Router();
const { PrismaClient } = require('../generated/client');
let prisma;
const getPrisma = () => {
  if (!prisma) {
    prisma = new PrismaClient();
  }
  return prisma;
};

router.get('/', async (req, res) => {
  const { userId } = req.query;
  try {
    const prismaClient = getPrisma();
    const where = userId ? { userId } : {};
    const bookings = await prismaClient.urgentBooking.findMany({ where });
    res.status(200).json(bookings);
  } catch (error) {
    console.error('Error fetching urgent bookings:', error);
    res.status(500).json({ error: 'Failed to fetch urgent bookings' });
  }
});

router.post('/', async (req, res) => {
  const { artistName, eventType, eventDate, venue, budget, message, userId } = req.body;

  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    const prismaClient = getPrisma();
    const newBooking = await prismaClient.urgentBooking.create({
      data: {
        artistName,
        eventType,
        eventDate: new Date(eventDate),
        venue,
        budget: parseFloat(budget),
        message,
        user: { connect: { id: userId } },
      },
    });
    res.status(201).json(newBooking);
  } catch (error) {
    console.error('Error creating urgent booking:', error);
    res.status(500).json({ error: 'Failed to create urgent booking' });
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const prismaClient = getPrisma();
    await prismaClient.urgentBooking.delete({
      where: { id },
    });
    res.status(204).send();
  } catch (error) {
    console.error(`Error deleting booking with id ${id}:`, error);
    res.status(500).json({ error: 'Failed to delete urgent booking' });
  }
});

module.exports = router;
