// Force-load environment variables from the server/.env file
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const express = require('express');
const { getPrisma } = require('../db');
const { UserRole, UrgentBookingStatus, TransactionType } = require('@prisma/client');
const { requireAuth, requireRosterSubscription } = require('../middleware');
const notificationService = require('../services/notificationService.js');
const paypalService = require('../services/paypalService.js');
const multer = require('multer');
const { Storage } = require('@google-cloud/storage');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const router = express.Router();

// --- Google Cloud Storage Configuration ---

// Initialize storage with credentials if available
const storage = process.env.GOOGLE_APPLICATION_CREDENTIALS
  ? new Storage({
      keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS,
    })
  : new Storage();

const bucketName = 'kalakrut-urgentbookings-submissions'; // A unique bucket for these submissions
const multerStorage = multer.memoryStorage();
const upload = multer({
  storage: multerStorage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100 MB limit
  },
});

const fullBookingInclude = {
    proposer: { select: { id: true, name: true, avatar: true, email: true } },
    recipient: { select: { id: true, name: true, avatar: true, paypalEmail: true, email: true } },
    serviceAgreement: true,
    chatHistory: {
        include: {
            sender: { select: { id: true, name: true, avatar: true } }
        }
    },
    history: {
        orderBy: { version: 'desc' }
    }
};


// Function to generate signed URLs for a booking's work submissions
const generateSignedUrlsForBooking = async (booking) => {
    if (!booking || !booking.workSubmissionUrl) {
        return booking;
    }

    try {
        if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
            console.error('[URGENT BOOKING SIGNED URL] GOOGLE_APPLICATION_CREDENTIALS not set. URL generation will likely fail.');
        }

        const workPaths = JSON.parse(booking.workSubmissionUrl);
        if (!Array.isArray(workPaths) || workPaths.length === 0) {
            booking.workSubmissionUrl = [];
            return booking;
        }

        const signedUrlResults = await Promise.allSettled(
            workPaths.map(path => {
                const options = {
                    version: 'v4',
                    action: 'read',
                    expires: Date.now() + 15 * 60 * 1000, // URLs expire in 15 minutes
                };
                if (!path || typeof path !== 'string') {
                    console.warn(`[URGENT BOOKING SIGNED URL] Invalid or empty path found in workSubmissionUrl for booking ${booking.id}. Skipping.`);
                    return Promise.reject(new Error('Invalid path'));
                }
                return storage.bucket(bucketName).file(path).getSignedUrl(options);
            })
        );

        const successfulUrls = [];
        signedUrlResults.forEach((result, index) => {
            if (result.status === 'fulfilled') {
                successfulUrls.push(result.value[0]);
            } else {
                console.error(
                    `[URGENT BOOKING SIGNED URL] Failed to generate signed URL for booking ${booking.id}, path: "${workPaths[index]}". Reason:`,
                    result.reason
                );
            }
        });

        booking.workSubmissionUrl = successfulUrls;

    } catch (error) {
        console.error(`[URGENT BOOKING SIGNED URL] Critical error in generateSignedUrlsForBooking for booking ${booking.id}:`, error);
        if (booking) {
            booking.workSubmissionUrl = [];
        }
    }
    return booking;
};


// --- CRUD and Lifecycle Management for Urgent Bookings ---

// GET /api/urgent-bookings/
router.get('/', requireAuth, async (req, res) => {
    const prisma = getPrisma();
    try {
        const { id: currentUserId, role: currentUserRole } = req.user;
        let whereClause = {};

        if (currentUserRole !== UserRole.ADMIN && currentUserRole !== UserRole.SYSTEM_ADMIN_LIVE) {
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
                recipient: { select: { id: true, name: true, avatar: true, paypalEmail: true } },
                serviceAgreement: true,
                chatHistory: {
                    include: {
                        sender: { select: { id: true, name: true, avatar: true } }
                    }
                },
                history: {
                    orderBy: { version: 'desc' }
                }
            },
            orderBy: {
                createdAt: 'desc',
            },
        });

        const bookingsWithSignedUrls = await Promise.all(
            bookings.map(generateSignedUrlsForBooking)
        );

        res.json(bookingsWithSignedUrls);
    } catch (error) {
        console.error('[URGENT BOOKING] Failed to fetch bookings:', error);
        res.status(500).json({ error: 'Failed to fetch urgent bookings.' });
    }
});

// GET /api/urgent-bookings/:id
router.get('/:id', requireAuth, async (req, res) => {
    const prisma = getPrisma();
    try {
        const { id: currentUserId, role: currentUserRole } = req.user;
        const bookingId = req.params.id;

        let whereClause = { id: bookingId };

        if (currentUserRole !== UserRole.ADMIN && currentUserRole !== UserRole.SYSTEM_ADMIN_LIVE) {
            whereClause.OR = [
                { proposerId: currentUserId },
                { recipientId: currentUserId }
            ];
        }

        const booking = await prisma.urgentBooking.findFirst({
            where: whereClause,
            include: {
                proposer: { select: { id: true, name: true, avatar: true } },
                recipient: { select: { id: true, name: true, avatar: true, paypalEmail: true } },
                serviceAgreement: true,
                chatHistory: {
                    include: {
                        sender: { select: { id: true, name: true, avatar: true } }
                    }
                },
                history: {
                    orderBy: { version: 'desc' }
                }
            },
        });

        if (!booking) {
            return res.status(404).json({ error: 'Urgent booking not found or access denied.' });
        }

        const bookingWithSignedUrls = await generateSignedUrlsForBooking(booking);

        res.json(bookingWithSignedUrls);
    } catch (error) {
        console.error(`[URGENT BOOKING] Failed to fetch booking ${req.params.id}:`, error);
        res.status(500).json({ error: 'Failed to fetch urgent booking.' });
    }
});


// POST /api/urgent-bookings/
router.post('/', requireAuth, requireRosterSubscription, express.json(), async (req, res) => {
    const prisma = getPrisma();
    const { artistName, eventName, eventDate, venue, budget, message, eventDescription, serviceAgreementContent, eventStartDateTime, eventEndDateTime } = req.body;
    const proposerId = req.user.id;
    const description = eventDescription ?? message ?? '';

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
                eventStartDateTime: eventStartDateTime ? new Date(eventStartDateTime) : null,
                eventEndDateTime: eventEndDateTime ? new Date(eventEndDateTime) : null,
                venue,
                budget: numericBudget,
                eventDescription: description,
                proposerId,
                recipientId: recipientUser.id,
                status: UrgentBookingStatus.DRAFT,
                serviceAgreementId: newServiceAgreement.id,
            },
            include: { 
                proposer: { select: { id: true, name: true } },
                recipient: { select: { id: true, name: true, paypalEmail: true } }
            },
        });

        res.status(201).json(newUrgentBooking);
    } catch (error) {
        console.error('[URGENT BOOKING] Failed to create draft:', error);
        res.status(500).json({ error: 'Failed to create urgent booking draft.' });
    }
});

// --- File Upload Endpoint ---
router.post('/:id/upload-work', requireAuth, upload.array('workFiles'), async (req, res) => { // Changed to upload.array
    const prisma = getPrisma();
    const { id: bookingId } = req.params;
    
    if (!req.files || req.files.length === 0) { // Check for multiple files
        return res.status(400).json({ error: 'No files uploaded.' });
    }

    try {
        const booking = await prisma.urgentBooking.findFirstOrThrow({
            where: {
                id: bookingId,
                recipientId: req.user.id,
                status: UrgentBookingStatus.IN_PROGRESS,
            }
        });

        const { v4: uuidv4 } = await import('uuid');
        const bucket = storage.bucket(bucketName);
        
        const uploadPromises = req.files.map(file => {
            const uniqueFilename = `${uuidv4()}-${file.originalname.replace(/\s+/g, '_')}`;
            const blobPath = `urgentbookings-work-submissions/${bookingId}/${uniqueFilename}`;
            const blob = bucket.file(blobPath);
            const blobStream = blob.createWriteStream({ resumable: false });

            return new Promise((resolve, reject) => {
                blobStream.on('error', (err) => {
                    console.error('[GCS UPLOAD] Stream Error:', err);
                    reject(err);
                });
                blobStream.on('finish', () => {
                    resolve(blobPath); // Resolve with the path
                });
                blobStream.end(file.buffer);
            });
        });

        const uploadedPaths = await Promise.all(uploadPromises);
        
        res.status(200).json({ paths: uploadedPaths }); // Return an array of paths

    } catch (error) {
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'Booking not found, you are not the recipient, or it is not in the correct status to submit work.' });
        }
        console.error('[URGENT BOOKING] Error in file upload endpoint:', error);
        res.status(500).json({ error: 'A server error occurred during file upload.' });
    }
});



// POST /api/urgent-bookings/:id/chat
router.post('/:id/chat', requireAuth, express.json(), async (req, res) => {
    const prisma = getPrisma();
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
router.put('/:id', requireAuth, express.json(), async (req, res, next) => {
    const prisma = getPrisma();
    const { id } = req.params;
    const {
        eventName,
        eventDate,
        eventStartDateTime,
        eventEndDateTime,
        venue,
        budget,
        eventDescription,
        serviceAgreementContent,
    } = req.body;

    try {
        const updatedBooking = await prisma.$transaction(async (tx) => {
            const booking = await tx.urgentBooking.findFirstOrThrow({
                where: { id, proposerId: req.user.id },
                include: { serviceAgreement: true },
            });

            if (![UrgentBookingStatus.DRAFT, UrgentBookingStatus.PENDING_ACCEPTANCE, UrgentBookingStatus.NEGOTIATION].includes(booking.status)) {
                const error = new Error(`Bookings can only be updated while in DRAFT, PENDING_ACCEPTANCE, or NEGOTIATION status. Current status: ${booking.status}`);
                error.statusCode = 403;
                throw error;
            }

            const updates = {};
            if (eventName !== undefined) updates.eventName = eventName;
            if (eventDate !== undefined) updates.eventDate = new Date(eventDate);
            if (eventStartDateTime !== undefined) updates.eventStartDateTime = eventStartDateTime ? new Date(eventStartDateTime) : null;
            if (eventEndDateTime !== undefined) updates.eventEndDateTime = eventEndDateTime ? new Date(eventEndDateTime) : null;
            if (venue !== undefined) updates.venue = venue;
            if (budget !== undefined) {
                const numericBudget = Number(budget);
                if (!Number.isFinite(numericBudget)) {
                    const error = new Error('Invalid budget amount.');
                    error.statusCode = 400;
                    throw error;
                }
                updates.budget = numericBudget;
            }
            if (eventDescription !== undefined) updates.eventDescription = eventDescription;

            const oldAgreement = booking.serviceAgreement?.content || '';
            const newAgreement = serviceAgreementContent !== undefined ? serviceAgreementContent : oldAgreement;

            const dateChanged = (d1, d2) => {
                const date1 = d1 ? new Date(d1).toISOString() : null;
                const date2 = d2 ? new Date(d2).toISOString() : null;
                return date1 !== date2;
            }

            const changed = 
                (updates.eventName !== undefined && updates.eventName !== booking.eventName) ||
                (updates.venue !== undefined && updates.venue !== booking.venue) ||
                (updates.budget !== undefined && updates.budget !== booking.budget) ||
                (updates.eventDescription !== undefined && updates.eventDescription !== booking.eventDescription) ||
                (updates.eventDate !== undefined && dateChanged(updates.eventDate, booking.eventDate)) ||
                (updates.eventStartDateTime !== undefined && dateChanged(updates.eventStartDateTime, booking.eventStartDateTime)) ||
                (updates.eventEndDateTime !== undefined && dateChanged(updates.eventEndDateTime, booking.eventEndDateTime)) ||
                (newAgreement !== oldAgreement);

            if (!changed) {
                const existingBooking = await tx.urgentBooking.findUnique({
                    where: { id },
                    include: fullBookingInclude,
                });
                return await generateSignedUrlsForBooking(existingBooking);
            }

            const latest = await tx.urgentBookingVersion.findFirst({
                where: { bookingId: id },
                orderBy: { version: 'desc' },
            });

            await tx.urgentBookingVersion.create({
                data: {
                    bookingId: id,
                    version: (latest?.version || 0) + 1,
                    updatedBy: req.user.id,
                    eventName: booking.eventName,
                    eventDate: booking.eventDate,
                    eventStartDateTime: booking.eventStartDateTime,
                    eventEndDateTime: booking.eventEndDateTime,
                    venue: booking.venue,
                    budget: booking.budget,
                    eventDescription: booking.eventDescription,
                    serviceAgreementContent: oldAgreement,
                },
            });

            await tx.urgentBooking.update({
                where: { id },
                data: updates,
            });

            if (serviceAgreementContent !== undefined && booking.serviceAgreementId) {
                await tx.serviceAgreement.update({
                    where: { id: booking.serviceAgreementId },
                    data: { content: serviceAgreementContent },
                });
            }

            const finalBooking = await tx.urgentBooking.findUnique({
                where: { id },
                include: fullBookingFlow,
            });
            return await generateSignedUrlsForBooking(finalBooking);
        }, {
            timeout: 15000, // 15 seconds
        });

        return res.json(updatedBooking);
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'Booking not found or you are not the creator.' });
        }
        console.error(`[URGENT BOOKING] Failed to update booking ${id}:`, error);
        res.status(500).json({ error: 'Failed to update booking.' });
    }
});


// DELETE /api/urgent-bookings/:id
router.delete('/:id', requireAuth, async (req, res) => {
    const prisma = getPrisma();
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
    const prisma = getPrisma();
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
        
        try {
            await notificationService.sendUrgentBookingRequest(booking.recipient, booking.proposer, booking);
        } catch (notificationError) {
            console.error(`[URGENT BOOKING SUBMISSION] Notification failed for booking ${id}, but the booking was submitted successfully. Error:`, notificationError);
        }

        res.json(updatedBooking);
    } catch (error) {
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'Booking not found or not owned by you.' });
        }
        console.error(`[URGENT BOOKING SUBMISSION] Critical error submitting booking ${id}:`, error);
        res.status(500).json({ error: 'Failed to submit booking.' });
    }
});

// POST /api/urgent-bookings/:id/respond
router.post('/:id/respond', requireAuth, express.json(), async (req, res) => {
    const prisma = getPrisma();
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
            include: fullBookingInclude
        });

        await notificationService.sendUrgentBookingResponse(booking.proposer, booking.recipient, booking, response);

        const bookingWithUrls = await generateSignedUrlsForBooking(updatedBooking);
        res.json(bookingWithUrls);
    } catch (error) {
        if (error.code === 'P2025') return res.status(404).json({ error: 'Booking not found or you are not the recipient.' });
        res.status(500).json({ error: 'Failed to respond to booking.' });
    }
});

// POST /api/urgent-bookings/:id/submit-work
// The body should contain `workSubmissionPaths`, an array of GCS object paths obtained from the upload endpoint.
router.post('/:id/submit-work', requireAuth, express.json(), async (req, res) => {
    const prisma = getPrisma();
    const { id } = req.params;
    const { workSubmissionPaths } = req.body;

    if (!workSubmissionPaths || !Array.isArray(workSubmissionPaths) || workSubmissionPaths.length === 0) {
        return res.status(400).json({ error: 'An array of workSubmissionPaths is required.' });
    }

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
            data: { 
                status: UrgentBookingStatus.WORK_SUBMITTED,
                workSubmissionUrl: JSON.stringify(workSubmissionPaths)
            },
            include: fullBookingInclude,
        });
        
        await notificationService.sendUrgentBookingWorkSubmitted(updatedBooking.proposer, updatedBooking.recipient, updatedBooking);

        const bookingWithUrls = await generateSignedUrlsForBooking(updatedBooking);
        res.json(bookingWithUrls);
    } catch (error) {
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'Booking not found or you are not the recipient.' });
        }
        console.error(`[URGENT BOOKING] Failed to submit work for booking ${id}:`, error);
        res.status(500).json({ error: error.message || 'An unexpected error occurred while trying to submit work.' });
    }
});


// POST /api/urgent-bookings/:id/complete
router.post('/:id/complete', requireAuth, async (req, res) => {
    const prisma = getPrisma();
    const { id } = req.params;
    const PLATFORM_FEE_PERCENTAGE = 0.05; // 5% platform fee

    try {
        const booking = await prisma.urgentBooking.findFirstOrThrow({
            where: { id, proposerId: req.user.id },
            include: { 
                recipient: true,
                proposer: true,
            }
        });

        if (booking.status !== UrgentBookingStatus.WORK_SUBMITTED) {
            return res.status(400).json({ error: 'Can only complete bookings after work has been submitted.' });
        }

        let eventConclusionTime = null;
        if (booking.eventEndDateTime) {
            eventConclusionTime = new Date(booking.eventEndDateTime);
        } else if (booking.eventDate) {
            eventConclusionTime = new Date(booking.eventDate);
            eventConclusionTime.setHours(23, 59, 59, 999); // End of the day
        }

        if (eventConclusionTime && eventConclusionTime > new Date()) {
            const readableDate = new Date(booking.eventDate).toLocaleDateString();
            const readableTime = booking.eventEndDateTime ? new Date(booking.eventEndDateTime).toLocaleTimeString() : 'end of day';
            return res.status(400).json({ 
                message: `Payment cannot be released until the event is over. The event concludes on ${readableDate} at approximately ${readableTime}.` 
            });
        }

        const recipient = await prisma.user.findUnique({ where: { id: booking.recipientId } });

        if (!recipient || !recipient.paypalEmail) {
            return res.status(400).json({ error: "Critical: The recipient does not have a PayPal email address set up." });
        }
        
        // --- Treasury User Fallback & Creation Logic ---
        let treasuryUser = await prisma.user.findFirst({
            where: { role: UserRole.SYSTEM_ADMIN_LIVE },
        });

        if (!treasuryUser) {
            const platformPaypalEmail = process.env.PLATFORM_PAYPAL_EMAIL;
            if (platformPaypalEmail) {
                treasuryUser = await prisma.user.findFirst({
                    where: { paypalEmail: platformPaypalEmail },
                });
            }
        }
        
        if (!treasuryUser) {
            const platformPaypalEmail = process.env.PLATFORM_PAYPAL_EMAIL;
            if (!platformPaypalEmail) {
                 return res.status(500).json({ 
                    error: "CRITICAL: PLATFORM_PAYPAL_EMAIL environment variable is not set and no treasury user exists. Cannot create treasury account."
                });
            }
            
            console.log(`[TREASURY_SETUP] Platform treasury user not found. Creating one with email: ${platformPaypalEmail}`);
            try {
                const randomPassword = crypto.randomBytes(16).toString('hex');
                const hashedPassword = await bcrypt.hash(randomPassword, 10);

                treasuryUser = await prisma.user.create({
                    data: {
                        name: "KalaKrut Platform Treasury",
                        email: platformPaypalEmail,
                        paypalEmail: platformPaypalEmail,
                        password: hashedPassword,
                        role: UserRole.SYSTEM_ADMIN_LIVE,
                        status: 'ACTIVE',
                    }
                });
                console.log(`[TREASURY_SETUP] Successfully created treasury user with ID: ${treasuryUser.id}`);
            } catch (creationError) {
                console.error(`[TREASURY_SETUP] CRITICAL: Failed to create platform treasury user.`, creationError);
                return res.status(500).json({
                    error: "Failed to create a platform treasury user account. Cannot process transaction."
                });
            }
        }
        // --- End Treasury User Logic ---

        const totalAmount = parseFloat(booking.budget);
        const feeAmount = totalAmount * PLATFORM_FEE_PERCENTAGE;
        const artistPayout = totalAmount - feeAmount;

        let paypalResult;

        if (process.env.SIMULATE_PAYPAL_PAYOUT === 'true') {
            console.warn(`[PAYPAL SIMULATION] SIMULATE_PAYPAL_PAYOUT is enabled. Skipping real payout for booking ${id}.`);
            const simulatedBatchId = `sim_${crypto.randomBytes(12).toString('hex')}`;
            paypalResult = {
                batch_header: {
                    payout_batch_id: simulatedBatchId,
                    batch_status: 'SIMULATED_SUCCESS'
                }
            };
        } else {
            try {
                paypalResult = await paypalService.createPaypalPayout(
                    recipient.paypalEmail,
                    artistPayout.toFixed(2),
                    'USD',
                    id // Pass booking ID for idempotency
                );
            } catch (paypalError) {
                console.error(`[PAYPAL PAYOUT] PayPal API Error for booking ${id}:`, JSON.stringify(paypalError, null, 2));
                const isCountryError = paypalError.message && paypalError.message.includes("country that is not allowed");
                const errorMessage = isCountryError
                    ? `The payout could not be completed because the recipient's country is not supported for this type of transaction. (PayPal Error: ${paypalError.name})`
                    : `A PayPal error occurred. Please check the server logs for details. (Error: ${paypalError.message})`;
                throw new Error(errorMessage);
            }
        }

        const finalResult = await prisma.$transaction(async (tx) => {
            await tx.fiatTransaction.create({
                data: {
                    user: { connect: { id: recipient.id } },
                    type: TransactionType.PAYOUT,
                    status: 'completed',
                    amount: artistPayout,
                    currency: 'USD',
                    referenceId: paypalResult.batch_header.payout_batch_id,
                    description: `Payout for urgent booking: ${booking.eventName}`,
                    notes: `Booking ID: ${booking.id}`,
                    urgentBooking: { 
                        connect: { id: id }
                    }
                },
            });

            await tx.fiatTransaction.create({
                data: {
                    user: { connect: { id: treasuryUser.id } },
                    type: TransactionType.PLATFORM_FEE,
                    status: 'completed',
                    amount: feeAmount,
                    currency: 'USD',
                    description: `5% fee from urgent booking: ${booking.eventName}`,
                    notes: `Booking ID: ${booking.id}, Proposer: ${booking.proposer.name}, Artist: ${recipient.name}`,
                    urgentBooking: { 
                        connect: { id: id }
                    }
                },
            });

            const updatedBooking = await tx.urgentBooking.update({
                where: { id },
                data: { status: UrgentBookingStatus.COMPLETED },
                include: fullBookingInclude
            });

            return updatedBooking;
        }, {
            timeout: 15000, // 15 seconds
        });

        await notificationService.sendUrgentBookingCompleted(recipient, booking.proposer, booking);
        
        const bookingWithUrls = await generateSignedUrlsForBooking(finalResult);

        res.json({ 
            message: 'Payment released successfully to the artist and platform fees have been processed.',
            booking: bookingWithUrls,
        });

    } catch (error) {
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'Booking not found or you are not the creator.' });
        }
        console.error(`[URGENT BOOKING] Failed to complete booking ${id}:`, error);
        res.status(500).json({ error: `Failed to complete booking: ${error.message}` });
    }
});


module.exports = router;
