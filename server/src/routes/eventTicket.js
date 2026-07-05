const express = require('express');
const { getPrisma } = require('../db.js');
const { requireAuth, requireRole } = require('../middleware.js');

const router = express.Router();
const prismaClient = getPrisma();

// Get all tickets owned by the currently authenticated user
router.get('/my-tickets', requireAuth, async (req, res) => {
  try {
    const eventTickets = await prismaClient.eventTicket.findMany({
      where: { ownerId: req.user.id },
      include: { event: true, owner: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(eventTickets);
  } catch (error) {
    console.error("Failed to fetch user\'s event tickets:", error);
    res.status(500).json({ error: 'Failed to fetch your event tickets' });
  }
});

// SECURED: Get all event tickets (Admins only)
router.get('/', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
  try {
    const eventTickets = await prismaClient.eventTicket.findMany({
      include: { event: true, owner: true },
      orderBy: { id: 'desc' },
    });
    res.json(eventTickets);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch event tickets' });
  }
});

// SECURED: Get a single event ticket by ID (Owner or Admin only)
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const eventTicket = await prismaClient.eventTicket.findUnique({
      where: { id },
      include: { event: true, owner: true },
    });

    if (!eventTicket) {
      return res.status(404).json({ error: 'Event ticket not found' });
    }

    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SYSTEM_ADMIN_LIVE';
    if (eventTicket.ownerId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden: You do not have permission to view this ticket.' });
    }

    res.json(eventTicket);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch event ticket' });
  }
});

// SECURED: Create a new event ticket manually (Admins only)
router.post('/', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
  const { eventId, ownerId, tokenId, contractAddress } = req.body;
  try {
    const newEventTicket = await prismaClient.eventTicket.create({
      data: { eventId, ownerId, tokenId, contractAddress },
      include: { event: true, owner: true },
    });
    res.status(201).json(newEventTicket);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create event ticket' });
  }
});

// SECURED: Buy a ticket for an event
router.post('/buy', requireAuth, async (req, res) => {
  const { eventId, quantity } = req.body;

  // 1. ADDED: Strict validation for quantity
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return res.status(400).json({ error: 'Invalid purchase quantity. Quantity must be a positive integer.' });
  }

  if (!eventId) {
    return res.status(400).json({ error: 'Missing required field: eventId' });
  }

  try {
    const result = await prismaClient.$transaction(async (prisma) => {
      const event = await prisma.event.findUnique({
        where: { id: eventId },
        include: { marketplaceItem: true }, // Include marketplace data to check the price
      });

      if (!event) { throw new Error('Event not found'); }

      // 2. ADDED: Payment verification logic
      // Check if the associated marketplace item has a price.
      const eventPrice = event.marketplaceItem?.price ?? 0;
      if (eventPrice > 0) {
        // This is a paid event. Block the purchase until payment is integrated.
        throw new Error('PaymentRequired');
      }

      // This is a free event, so proceed.
      if (event.totalTickets < quantity) { throw new Error('Not enough tickets available'); }

      const updatedEvent = await prisma.event.update({
        where: { id: eventId },
        data: { totalTickets: { decrement: quantity } },
      });

      const tickets = [];
      for (let i = 0; i < quantity; i++) {
        const newTicket = await prisma.eventTicket.create({
          data: {
            eventId: eventId,
            ownerId: req.user.id, // Use authenticated user's ID
          },
        });
        tickets.push(newTicket);
      }
      return { updatedEvent, tickets };
    });

    res.status(201).json({
      message: `${quantity} ticket(s) purchased successfully for event ${result.updatedEvent.name}`,
      tickets: result.tickets,
    });

  } catch (error) {
    console.error('Failed to buy ticket:', error);
    if (error.message === 'Event not found') { return res.status(404).json({ error: error.message }); }
    if (error.message === 'Not enough tickets available') { return res.status(400).json({ error: error.message }); }
    // Handle our custom payment error
    if (error.message === 'PaymentRequired') {
      return res.status(402).json({ error: 'This is a paid event. Ticket purchase via this endpoint requires payment integration.' });
    }
    res.status(500).json({ error: 'Failed to process ticket purchase' });
  }
});


// SECURED: Validate/redeem a ticket (Organizer or Admin only)
router.post('/:id/validate', requireAuth, requireRole(['ORGANIZER', 'ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
  const { id } = req.params;
  try {
    const ticket = await prismaClient.eventTicket.findUnique({ where: { id } });
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found.' });
    }
    if (ticket.status === 'REDEEMED') {
      return res.status(409).json({ error: 'This ticket has already been redeemed.' });
    }

    const updatedTicket = await prismaClient.eventTicket.update({
      where: { id },
      data: { status: 'REDEEMED' },
      include: { event: true, owner: true },
    });

    res.json({ message: 'Ticket successfully validated.', ticket: updatedTicket });

  } catch (error) {
    console.error(`Failed to validate ticket ${id}:`, error);
    res.status(500).json({ error: 'Failed to validate ticket.' });
  }
});

// SECURED: Delete an event ticket (Admins only)
router.delete('/:id', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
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
