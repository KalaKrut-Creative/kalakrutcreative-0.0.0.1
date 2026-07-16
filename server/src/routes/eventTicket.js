const express = require('express');
const { getPrisma } = require('../db.js');
const { requireAuth, requireRole } = require('../middleware.js');
const { TicketStatus } = require('@prisma/client');
const crypto = require('crypto');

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
  const { eventId, ownerId, status, purchaseReferenceId } = req.body;
  try {
    const newEventTicket = await prismaClient.eventTicket.create({
      data: { 
        eventId, 
        ownerId, 
        status: status || TicketStatus.ISSUED,
        purchaseReferenceId,
        // Note: Manually created tickets will not have a redeem code unless one is added separately.
      },
      include: { event: true, owner: true },
    });
    res.status(201).json(newEventTicket);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create event ticket' });
  }
});

// NOTE: The /buy endpoint is now obsolete. The purchasing logic is handled atomically
// within the /api/fiat-transactions/paypal/capture-order endpoint.

/**
 * @swagger
 * /api/event-tickets/validate:
 *   post:
 *     summary: Validate and redeem an event ticket
 *     description: Validates a ticket using its redemption code. Only the event organizer or an admin can redeem a ticket. The ticket status must be ISSUED.
 *     tags: [EventTickets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - redeemCode
 *             properties:
 *               redeemCode: { type: 'string', description: 'The unique code provided to the user upon ticket purchase.' }
 *     responses:
 *       200:
 *         description: Ticket successfully validated and redeemed.
 *       400:
 *         description: Redeem code is required, or the ticket is not in a redeemable state.
 *       403:
 *         description: Forbidden. User is not authorized to validate this ticket.
 *       404:
 *         description: Ticket not found or invalid code.
 *       409:
 *         description: This ticket has already been redeemed.
 */
router.post('/validate', requireAuth, requireRole(['ORGANIZER', 'ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
  const { redeemCode } = req.body;
  const validatorId = req.user.id;
  const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SYSTEM_ADMIN_LIVE';

  if (!redeemCode) {
    return res.status(400).json({ error: 'Redemption code is required.' });
  }

  const redeemCodeHash = crypto.createHash('sha256').update(redeemCode).digest('hex');

  try {
    const ticketToValidate = await prismaClient.eventTicket.findUnique({
      where: { redeemCodeHash },
      include: { event: true },
    });

    if (!ticketToValidate) {
      return res.status(404).json({ error: 'Ticket not found or invalid code.' });
    }

    // Preserve the security check: only the organizer of this specific event can validate.
    if (ticketToValidate.event.organizerId !== validatorId && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden: You are not authorized to validate tickets for this event.' });
    }

    if (ticketToValidate.status === TicketStatus.REDEEMED) {
      return res.status(409).json({ error: 'This ticket has already been redeemed.' });
    }

    // Enforce the state machine: only ISSUED tickets can be redeemed.
    if (ticketToValidate.status !== TicketStatus.ISSUED) {
      return res.status(400).json({ error: `Cannot redeem a ticket with status: ${ticketToValidate.status}` });
    }

    const updatedTicket = await prismaClient.eventTicket.update({
      where: { id: ticketToValidate.id },
      data: { 
        status: TicketStatus.REDEEMED,
        redeemedAt: new Date(),
        redeemedById: validatorId,
       },
      include: { event: true, owner: true },
    });

    res.json({ message: 'Ticket successfully validated and redeemed.', ticket: updatedTicket });

  } catch (error) {
    console.error(`Failed to validate ticket:`, error);
    res.status(500).json({ error: 'Failed to validate ticket.' });
  }
});

// SECURED: Delete an event ticket (Admins only)
router.delete('/:id', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
  const { id } = req.params;
  try {
    await prismaClient.eventTicket.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Event ticket not found' });
    }
    res.status(500).json({ error: 'Failed to delete event ticket' });
  }
});

module.exports = router;
