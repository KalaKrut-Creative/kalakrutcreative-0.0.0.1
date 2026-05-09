const express = require('express');
const { getPrisma } = require('../db.js');

const router = express.Router();
const prismaClient = getPrisma();

// Get all event tickets
router.get('/', async (req, res) => {
  try {
    const eventTickets = await prismaClient.eventTicket.findMany({
      include: { event: true, owner: true },
    });
    res.json(eventTickets);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch event tickets' });
  }
});

// Get a single event ticket by ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const eventTicket = await prismaClient.eventTicket.findUnique({
      where: { id },
      include: { event: true, owner: true },
    });
    if (eventTicket) {
      res.json(eventTicket);
    } else {
      res.status(404).json({ error: 'Event ticket not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch event ticket' });
  }
});

// Create a new event ticket
router.post('/', async (req, res) => {
  const { eventId, ownerId, tokenId, contractAddress } = req.body;
  try {
    const newEventTicket = await prismaClient.eventTicket.create({
      data: {
        eventId,
        ownerId,
        tokenId,
        contractAddress,
      },
      include: { event: true, owner: true },
    });
    res.status(201).json(newEventTicket);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create event ticket' });
  }
});

// Buy a ticket for an event
router.post('/buy', async (req, res) => {
  const { eventId, userId, quantity } = req.body;

  if (!eventId || !userId || !quantity) {
    return res.status(400).json({ error: 'Missing required fields: eventId, userId, quantity' });
  }

  try {
    const result = await prismaClient.$transaction(async (prisma) => {
      const event = await prisma.event.findUnique({
        where: { id: eventId },
      });

      if (!event) {
        throw new Error('Event not found');
      }

      if (event.totalTickets < quantity) {
        throw new Error('Not enough tickets available');
      }

      const updatedEvent = await prisma.event.update({
        where: { id: eventId },
        data: {
          totalTickets: {
            decrement: quantity,
          },
        },
      });

      const tickets = [];
      for (let i = 0; i < quantity; i++) {
        const newTicket = await prisma.eventTicket.create({
          data: {
            eventId: eventId,
            ownerId: userId,
          },
        });
        tickets.push(newTicket);
      }

      return { updatedEvent, tickets };
    });

    res.status(201).json({
      message: `${quantity} ticket(s) purchased successfully for event ${result.updatedEvent.name}`,
      event: result.updatedEvent,
      tickets: result.tickets,
    });

  } catch (error) {
    console.error('Failed to buy ticket:', error);
    if (error.message === 'Event not found') {
      return res.status(404).json({ error: error.message });
    }
    if (error.message === 'Not enough tickets available') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Failed to process ticket purchase' });
  }
});

// This model does not have any updatable fields, so we do not include a PUT route.

// Delete an event ticket
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await prismaClient.eventTicket.delete({
      where: { id },
    });
    res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Event ticket not found' });
    }
    res.status(500).json({ error: 'Failed to delete event ticket' });
  }
});

module.exports = router;
