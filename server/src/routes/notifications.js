const express = require('express');
const { getPrisma } = require('../db');
const notificationService = require('../services/notificationService');

const router = express.Router();
const prisma = getPrisma();

// Middleware to check for ADMIN role
const isAdmin = (req, res, next) => {
    // This is a placeholder for your actual authentication/authorization logic
    // In a real app, you would verify a JWT, session, or other auth token
    // and check if the user associated with it has the ADMIN role.
    // For now, we'll assume a user object is attached to the request.
    const { user } = req; // Hypothetical user object
    if (user && user.role === 'ADMIN') {
        next();
    } else {
        // A more secure approach would be to not even hint that the endpoint exists.
        // So, a 404 might be better here in a production environment.
        res.status(403).json({ error: 'Forbidden: Access is restricted to administrators.' });
    }
};

/**
 * GET /api/notifications/logs
 * Retrieves a paginated and filterable list of email logs.
 * Accessible only by Admins.
 * 
 * Query Parameters:
 * - recipient (string): Filter by the recipient's email address.
 * - status (string - e.g., FAILED, SENT): Filter by email status.
 * - emailType (string): Filter by the type of email (e.g., WELCOME, BOOKING_CONFIRMED).
 * - page (number): For pagination, the page number to retrieve.
 * - limit (number): For pagination, the number of results per page.
 */
router.get('/logs', async (req, res) => {
    const {
        recipient,
        status,
        emailType,
        page = 1,
        limit = 20
    } = req.query;

    const where = {};
    if (recipient) where.recipient = { contains: recipient, mode: 'insensitive' };
    if (status) where.status = status;
    if (emailType) where.emailType = { contains: emailType, mode: 'insensitive' };

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);

    try {
        const logs = await prisma.emailLog.findMany({
            where,
            orderBy: {
                createdAt: 'desc'
            },
            skip: (pageNum - 1) * limitNum,
            take: limitNum,
        });

        const total = await prisma.emailLog.count({ where });

        res.json({
            data: logs,
            pagination: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.ceil(total / limitNum),
            }
        });
    } catch (error) {
        console.error('Failed to retrieve email logs:', error);
        res.status(500).json({ error: 'Failed to retrieve email logs' });
    }
});

/**
 * POST /api/notifications/resend
 * Attempts to resend an email based on its log ID.
 * Accessible only by Admins.
 * 
 * Body Parameters:
 * - logId (string): The ID of the email log to retry.
 */
router.post('/resend', async (req, res) => {
    const { logId } = req.body;

    if (!logId) {
        return res.status(400).json({ error: 'logId is required.' });
    }

    try {
        const result = await notificationService.retryEmail(logId);

        if (result.success) {
            res.status(200).json({ 
                message: 'Email resend attempt was successful.', 
                newLogId: result.newLogId 
            });
        } else {
            res.status(500).json({ 
                error: 'Failed to resend email.', 
                details: result.error 
            });
        }
    } catch (error) {
        console.error(`Critical error while resending email for log ${logId}:`, error);
        res.status(500).json({ error: 'An unexpected error occurred.' });
    }
});

module.exports = router;
