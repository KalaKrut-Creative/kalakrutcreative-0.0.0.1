const express = require('express');
const router = express.Router();
const { getPrisma } = require('../db');
const { requireAuth, requireRole } = require('../middleware'); // Import auth middleware
const notificationService = require('../services/notificationService');

const prisma = getPrisma();

// Get all urgent bookings (accessible to all authenticated users)
router.get('/', requireAuth, async (req, res) => {
  try {
    const urgentBookings = await prisma.urgentBooking.findMany({
      include: {
        user: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
    res.json(urgentBookings);
  } catch (error) {
    console.error('Failed to get urgent bookings:', error);
    res.status(500).json({ error: 'Failed to get urgent bookings' });
  }
});

// Create a new urgent booking request - PROTECTED
router.post('/', requireAuth, async (req, res) => {
    // proposerId is now taken from the authenticated user, not the body
    const {
        artistName,
        eventName,
        eventDate,
        venue,
        budget,
        message,
    } = req.body;

    if (!artistName || !eventName || !eventDate || !venue || !budget) {
        return res.status(400).json({ error: 'Missing required fields for urgent booking.' });
    }

    try {
        const numericBudget = parseFloat(budget);
        if (isNaN(numericBudget)) {
            return res.status(400).json({ error: 'Invalid budget amount.' });
        }

        const newUrgentBooking = await prisma.urgentBooking.create({
            data: {
                artistName,
                eventType: eventName,
                eventDate: new Date(eventDate),
                venue,
                budget: numericBudget,
                message,
                status: 'Pending', // Default status
                user: { connect: { id: req.user.id } }, // Connect to the logged-in user
            },
            include: { user: true },
        });
        
        res.status(201).json(newUrgentBooking);
    } catch (error) {
        console.error('Failed to create urgent booking:', error);
        res.status(500).json({ error: 'Failed to create urgent booking.' });
    }
});

// Admin: Update the status of an urgent booking - PROTECTED (Admin Only)
router.put('/:id/status', requireAuth, requireRole('ADMIN'), async (req, res) => {
    const { id } = req.params;
    const { status } = req.body; // Expecting "Approved" or "Rejected"

    if (!status || !['Approved', 'Rejected'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status. Must be "Approved" or "Rejected".' });
    }

    try {
        const updatedBooking = await prisma.urgentBooking.update({
            where: { id },
            data: { status },
            include: { user: true },
        });

        if (updatedBooking.user) {
            if (status === 'Approved') {
                await notificationService.sendUrgentBookingApproved(updatedBooking.user, updatedBooking);
            } else if (status === 'Rejected') {
                await notificationService.sendUrgentBookingRejected(updatedBooking.user, updatedBooking);
            }
        }

        res.json(updatedBooking);
    } catch (error) {
        if (error.code === 'P2025') { // Prisma code for record not found
            return res.status(404).json({ error: 'Urgent booking not found.' });
        }
        console.error(`Failed to update urgent booking ${id}:`, error);
        res.status(500).json({ error: 'Failed to update urgent booking status.' });
    }
});

module.exports = router;
