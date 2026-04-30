const express = require('express');
const router = express.Router();
const { getPrisma } = require('../db');
const { sendEmail } = require('../utils/email.js'); // Import the email utility

// Get all urgent bookings
router.get('/', async (req, res) => {
  try {
    const prisma = getPrisma();
    const urgentBookings = await prisma.urgentBooking.findMany({
      include: {
        user: true, // Changed from proposer to user to match the schema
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

// Create a new urgent booking request
router.post('/', async (req, res) => {
    const {
        artistName,
        eventName,
        eventDate,
        venue,
        budget,
        message,
        proposerId,
    } = req.body;

    if (!artistName || !eventName || !eventDate || !venue || !budget || !proposerId) {
        return res.status(400).json({ error: 'Missing required fields for urgent booking.' });
    }

    try {
        const prisma = getPrisma();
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
                user: { connect: { id: proposerId } },
            },
            include: { user: true },
        });
        
        res.status(201).json(newUrgentBooking);
    } catch (error) {
        console.error('Failed to create urgent booking:', error);
        res.status(500).json({ error: 'Failed to create urgent booking.' });
    }
});

// Admin: Update the status of an urgent booking
router.put('/:id/status', async (req, res) => {
    const { id } = req.params;
    const { status } = req.body; // Expecting "Approved" or "Rejected"

    if (!status || !['Approved', 'Rejected'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status. Must be "Approved" or "Rejected".' });
    }

    try {
        const prisma = getPrisma();
        const updatedBooking = await prisma.urgentBooking.update({
            where: { id },
            data: { status },
            include: { user: true },
        });

        // --- ADDING EMAIL NOTIFICATION ---
        if (updatedBooking.user && updatedBooking.user.email) {
            const subject = `Your Urgent Booking Request for "${updatedBooking.eventType}" has been ${status}`;
            const text = `Hello ${updatedBooking.user.name},\n\nYour urgent booking request for the event "${updatedBooking.eventType}" has been ${status}.\n\nCheck the Roster section of the app for details.`;
            const html = `<p>Hello ${updatedBooking.user.name},</p><p>Your urgent booking request for the event "<strong>${updatedBooking.eventType}</strong>" has been <strong>${status}</strong>.</p><p>Check the Roster section of the app for details.</p>`;
            
            await sendEmail(updatedBooking.user.email, null, subject, text, html);
        }
        // --- END OF ADDITION ---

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
