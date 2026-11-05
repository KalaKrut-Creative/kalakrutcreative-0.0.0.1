const express = require('express');
const { PrismaClient, UrgentBookingStatus, UserRole } = require('@prisma/client');
const { requireAuth, requireRosterSubscription } = require('../middleware');
const notificationService = require('../services/notificationService');

const router = express.Router();
const prisma = new PrismaClient();

// --- CRUD and Lifecycle Management for Urgent Bookings ---

// GET /api/urgent-bookings/
router.get('/', requireAuth, async (req, res) => {
    try {
        const { id: currentUserId, role: currentUserRole } = req.user;
        let whereClause = {};

        if (currentUserRole === UserRole.ADMIN || currentUserRole === UserRole.SYSTEM_ADMIN_LIVE) {
            // Admins can see all bookings
        } else {
            whereClause = {
                OR: [
                    { proposerId: currentUserId },
                    { recipientId: currentUserId }
                ],
            };
        }

        const bookings = await prisma.urgentBooking.findMany({
            where: whereClause,
            include: {
                proposer: { select: { id: true, name: true, avatar: true } },
                recipient: { select: { id: true, name: true, avatar: true } },
                serviceAgreement: true,
                chatHistory: {
                    include: {
                        sender: { select: { id: true, name: true, avatar: true } }
                    }
                }
            },
            orderBy: {
                createdAt: 'desc',
            },
        });
        res.json(bookings);
    } catch (error) {
        console.error('[URGENT BOOKING] Failed to fetch bookings:', error);
        res.status(500).json({ error: 'Failed to fetch urgent bookings.' });
    }
});

// GET /api/urgent-bookings/:id
router.get('/:id', requireAuth, async (req, res) => {
    try {
        const booking = await prisma.urgentBooking.findFirst({
            where: {
                id: req.params.id,
                OR: [
                    { proposerId: req.user.id },
                    { recipientId: req.user.id }
                ],
            },
            include: {
                proposer: { select: { id: true, name: true, avatar: true } },
                recipient: { select: { id: true, name: true, avatar: true } },
                serviceAgreement: true,
                chatHistory: {
                    include: {
                        sender: { select: { id: true, name: true, avatar: true } }
                    }
                }
            },
        });

        if (!booking) {
            return res.status(404).json({ error: 'Urgent booking not found or access denied.' });
        }
        res.json(booking);
    } catch (error) {
        console.error(`[URGENT BOOKING] Failed to fetch booking ${req.params.id}:`, error);
        res.status(500).json({ error: 'Failed to fetch urgent booking.' });
    }
});

// POST /api/urgent-bookings/
router.post('/', requireAuth, requireRosterSubscription, async (req, res) => {
    const { artistName, eventName, eventDate, venue, budget, message, serviceAgreementContent } = req.body;
    const proposerId = req.user.id;

    if (!artistName || !eventName || !eventDate || !budget) {
        return res.status(400).json({ error: 'Missing required fields for urgent booking.' });
    }

    try {
        const numericBudget = parseFloat(budget);
        if (isNaN(numericBudget)) return res.status(400).json({ error: 'Invalid budget amount.' });

        const recipientUser = await prisma.user.findFirst({
            where: {
                name: {
                    equals: artistName,
                    mode: 'insensitive',
                },
            },
        });

        if (!recipientUser) {
            return res.status(404).json({ error: `Artist with name '${artistName}' not found.` });
        }

        const bookableRoles = [
            UserRole.ARTIST,
            UserRole.SERVICE_PROVIDER,
            UserRole.VENUE,
            UserRole.ORGANIZER,
            UserRole.SPONSOR,
            UserRole.ADMIN,
            UserRole.SYSTEM_ADMIN_LIVE,
        ];

        if (!bookableRoles.includes(recipientUser.role)) {
            return res.status(400).json({ error: `The user '${artistName}' is not a bookable artist or service provider.` });
        }

        const newServiceAgreement = await prisma.serviceAgreement.create({
            data: {
                content: serviceAgreementContent || '',
            }
        });

        const newUrgentBooking = await prisma.urgentBooking.create({
            data: {
                artistName: recipientUser.name, // Use the canonical name from the DB
                eventName,
                eventDate: new Date(eventDate),
                venue,
                budget: numericBudget,
                eventDescription: message || null,
                proposerId,
                recipientId: recipientUser.id,
                status: UrgentBookingStatus.DRAFT,
                serviceAgreementId: newServiceAgreement.id,
            },
            include: { 
                proposer: { select: { id: true, name: true } },
                recipient: { select: { id: true, name: true } }
            },
        });

        res.status(201).json(newUrgentBooking);
    } catch (error) {
        console.error('[URGENT BOOKING] Failed to create draft:', error);
        res.status(500).json({ error: 'Failed to create urgent booking draft.' });
    }
});

// POST /api/urgent-bookings/:id/chat
router.post('/:id/chat', requireAuth, async (req, res) => {
    const { id: bookingId } = req.params;
    const { message } = req.body;
    const senderId = req.user.id;

    if (!message) {
        return res.status(400).json({ error: 'Message content is required.' });
    }

    try {
        const booking = await prisma.urgentBooking.findFirstOrThrow({
            where: {
                id: bookingId,
                OR: [
                    { proposerId: senderId },
                    { recipientId: senderId }
                ]
            }
        });

        const newMessage = await prisma.urgentBookingChatMessage.create({
            data: {
                text: message,
                senderId,
                bookingId,
            },
            include: {
                sender: { select: { id: true, name: true, avatar: true } }
            }
        });

        // TODO: Send real-time notifications to the other party

        res.status(201).json(newMessage);
    } catch (error) {
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'Booking not found or you are not part of this booking.' });
        }
        console.error(`[URGENT BOOKING] Failed to send message for booking ${bookingId}:`, error);
        res.status(500).json({ error: 'Failed to send message.' });
    }
});

// PUT /api/urgent-bookings/:id
router.put('/:id', requireAuth, async (req, res) => {
    const { id } = req.params;
    const { eventName, eventDate, venue, budget, message } = req.body;

    try {
        const booking = await prisma.urgentBooking.findFirstOrThrow({
            where: { id, proposerId: req.user.id },
        });

        if (booking.status !== UrgentBookingStatus.DRAFT) {
            return res.status(400).json({ error: `Bookings can only be updated while in DRAFT status. Current status: ${booking.status}` });
        }

        const updates = {};
        if (eventName) updates.eventName = eventName;
        if (eventDate) updates.eventDate = new Date(eventDate);
        if (venue) updates.venue = venue;
        if (budget) {
            const numericBudget = parseFloat(budget);
            if (isNaN(numericBudget)) return res.status(400).json({ error: 'Invalid budget amount.' });
            updates.budget = numericBudget;
        }
        if (message) updates.eventDescription = message;

        const updatedBooking = await prisma.urgentBooking.update({
            where: { id },
            data: updates,
        });

        res.json(updatedBooking);
    } catch (error) {
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'Booking not found or you are not the creator.' });
        }
        console.error(`[URGENT BOOKING] Failed to update booking ${id}:`, error);
        res.status(500).json({ error: 'Failed to update booking.' });
    }
});

// DELETE /api/urgent-bookings/:id
router.delete('/:id', requireAuth, async (req, res) => {
    const { id } = req.params;

    if (req.user.role !== UserRole.ADMIN && req.user.role !== UserRole.SYSTEM_ADMIN_LIVE) {
        return res.status(403).json({ error: 'Only administrators can delete bookings.' });
    }

    try {
        await prisma.urgentBooking.delete({ where: { id } });
        res.status(204).send();
    } catch (error) {
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'Booking not found.' });
        }
        console.error(`[URGENT BOOKING] Failed to delete booking ${id}:`, error);
        res.status(500).json({ error: 'Failed to delete booking.' });
    }
});

// POST /api/urgent-bookings/:id/submit
router.post('/:id/submit', requireAuth, async (req, res) => {
    const { id } = req.params;
    try {
        const booking = await prisma.urgentBooking.findFirstOrThrow({
            where: { id, proposerId: req.user.id },
            include: { recipient: true, proposer: true }
        });

        if (booking.status !== UrgentBookingStatus.DRAFT) {
            return res.status(400).json({ error: 'Only DRAFT bookings can be submitted.' });
        }

        const updatedBooking = await prisma.urgentBooking.update({
            where: { id },
            data: { status: UrgentBookingStatus.PENDING_ACCEPTANCE },
        });
        
        await notificationService.sendUrgentBookingRequest(booking.recipient, booking.proposer, booking);

        res.json(updatedBooking);
    } catch (error) {
        if (error.code === 'P2025') return res.status(404).json({ error: 'Booking not found or not owned by you.' });
        res.status(500).json({ error: 'Failed to submit booking.' });
    }
});

// POST /api/urgent-bookings/:id/respond
router.post('/:id/respond', requireAuth, async (req, res) => {
    const { id } = req.params;
    const { response } = req.body; // 'ACCEPTED' or 'REJECTED'

    if (!['ACCEPTED', 'REJECTED'].includes(response)) {
        return res.status(400).json({ error: 'Invalid response. Must be "ACCEPTED" or "REJECTED".' });
    }
    
    try {
        const booking = await prisma.urgentBooking.findFirstOrThrow({
            where: { id, recipientId: req.user.id },
            include: { proposer: true, recipient: true }
        });

        if (booking.status !== UrgentBookingStatus.PENDING_ACCEPTANCE) {
            return res.status(400).json({ error: `Can only respond to bookings that are PENDING_ACCEPTANCE.` });
        }

        const newStatus = response === 'ACCEPTED' ? UrgentBookingStatus.IN_PROGRESS : UrgentBookingStatus.REJECTED;

        const updatedBooking = await prisma.urgentBooking.update({
            where: { id },
            data: { status: newStatus },
        });

        await notificationService.sendUrgentBookingResponse(booking.proposer, booking.recipient, booking, response);

        res.json(updatedBooking);
    } catch (error) {
        if (error.code === 'P2025') return res.status(404).json({ error: 'Booking not found or you are not the recipient.' });
        res.status(500).json({ error: 'Failed to respond to booking.' });
    }
});

// POST /api/urgent-bookings/:id/submit-work
router.post('/:id/submit-work', requireAuth, async (req, res) => {
    const { id } = req.params;
    try {
        const booking = await prisma.urgentBooking.findFirstOrThrow({
            where: { id, recipientId: req.user.id },
             include: { proposer: true, recipient: true }
        });

        if (booking.status !== UrgentBookingStatus.IN_PROGRESS) {
            return res.status(400).json({ error: 'Work can only be submitted for bookings that are IN_PROGRESS.' });
        }

        const updatedBooking = await prisma.urgentBooking.update({
            where: { id },
            data: { status: UrgentBookingStatus.WORK_SUBMITTED },
        });
        
        await notificationService.sendUrgentBookingWorkSubmitted(booking.proposer, booking.recipient, booking);

        res.json(updatedBooking);
    } catch (error) {
        if (error.code === 'P2025') return res.status(404).json({ error: 'Booking not found or you are not the recipient.' });
        res.status(500).json({ error: 'Failed to submit work.' });
    }
});

// POST /api/urgent-bookings/:id/complete
router.post('/:id/complete', requireAuth, async (req, res) => {
    const { id } = req.params;
    try {
        const booking = await prisma.urgentBooking.findFirstOrThrow({
            where: { id, proposerId: req.user.id },
            include: { recipient: true, proposer: true }
        });

        if (booking.status !== UrgentBookingStatus.WORK_SUBMITTED) {
            return res.status(400).json({ error: 'Can only complete bookings after work has been submitted.' });
        }

        const updatedBooking = await prisma.urgentBooking.update({
            where: { id },
            data: { status: UrgentBookingStatus.COMPLETED },
        });
        
        await notificationService.sendUrgentBookingCompleted(booking.recipient, booking.proposer, booking);

        res.json(updatedBooking);
    } catch (error) {
        if (error.code === 'P2025') return res.status(404).json({ error: 'Booking not found or you are not the creator.' });
        res.status(500).json({ error: 'Failed to complete booking.' });
    }
});


module.exports = router;
