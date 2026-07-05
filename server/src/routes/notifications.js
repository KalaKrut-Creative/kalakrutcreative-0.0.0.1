const express = require('express');
const { getPrisma } = require('../db');
const notificationService = require('../services/notificationService');
const { requireAuth, requireRole } = require('../middleware.js'); // Correctly import the middleware

const router = express.Router();
const prisma = getPrisma();

// The old, unused isAdmin placeholder has been removed.

/**
 * GET /api/notifications/logs
 * Retrieves a paginated and filterable list of email logs.
 * Accessible only by Admins.
 */
// SECURED: Added requireAuth and requireRole to restrict access to Admins.
router.get('/logs', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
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
 */
// SECURED: Added requireAuth and requireRole to restrict access to Admins.
router.post('/resend', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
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
