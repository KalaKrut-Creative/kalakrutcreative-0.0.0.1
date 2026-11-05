const express = require('express');
const { getPrisma } = require('../db');
const { requireAuth } = require('../middleware');
const { UserRole } = require('@prisma/client');
const notificationService = require('../services/notificationService');

const router = express.Router();

/**
 * @swagger
 * /api/roster-subscription/activate:
 *   post:
 *     summary: Activates or updates the Roster subscription for the authenticated user.
 *     description: |
 *       This endpoint correctly handles subscription activation post-payment.
 *       It ensures the Prisma client is initialized within the handler to prevent crashes.
 *     tags:
 *       - Roster Subscription
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Subscription successfully activated.
 *       500:
 *         description: An internal server error occurred.
 */
router.post('/activate', requireAuth, async (req, res) => {
    // DEFINITIVE FIX: Initialize Prisma Client inside the route handler.
    // This prevents the 'Cannot read properties of undefined (reading 'upsert')' error
    // by ensuring prisma is defined at request time, not module load time.
    const prisma = getPrisma();

    if (!req.user || !req.user.id) {
        return res.status(403).json({ error: 'Authentication failed. User not found.' });
    }

    const userId = req.user.id;

    try {
        const currentUser = await prisma.user.findUnique({ where: { id: userId } });

        if (!currentUser) {
            return res.status(404).json({ error: 'User not found.' });
        }

        // Step 1: Create or update the subscription record.
        const now = new Date();
        const expiryDate = new Date(new Date().setMonth(now.getMonth() + 1));

        await prisma.rosterSubscription.upsert({
            where: { userId: userId },
            update: {
                status: 'ACTIVE',
                startDate: now,
                expiryDate: expiryDate,
            },
            create: {
                userId: userId,
                status: 'ACTIVE',
                startDate: now,
                expiryDate: expiryDate,
            },
        });
        console.log(`[ROSTER-SUB] Upserted ACTIVE subscription record for user ${userId}.`);

        // Step 2: Conditionally update role. DO NOT demote privileged users.
        let updatedUser = currentUser;
        const privilegedRoles = [UserRole.ARTIST, UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE, UserRole.REVELLER];

        if (!privilegedRoles.includes(currentUser.role)) {
            updatedUser = await prisma.user.update({
                where: { id: userId },
                data: { role: UserRole.REVELLER },
            });
            console.log(`[ROSTER-SUB] Upgraded user ${userId} from '${currentUser.role}' to 'REVELLER'.`);
        } else {
            console.log(`[ROSTER-SUB] User ${userId} retains privileged role '${currentUser.role}'. No role change needed.`);
        }

        // Step 3: Send notification and respond.
        notificationService.sendRosterSubscriptionSuccess(updatedUser).catch(err => {
            console.error(`[NOTIFICATION] Failed to send Roster success email to ${updatedUser.email}:`, err);
        });

        res.status(200).json({
            message: 'Subscription activated successfully!',
            user: updatedUser,
        });

    } catch (error) {
        console.error(`[ROSTER-SUB] Critical error during subscription activation for user ${userId}:`, error);
        res.status(500).json({ error: 'Failed to activate subscription on the server. Please check the logs.' });
    }
});

/**
 * @swagger
 * /api/roster-subscription/status:
 *   get:
 *     summary: Checks the Roster subscription status for the authenticated user.
 *     description: Returns a boolean indicating if the user has an active Roster subscription.
 *     tags:
 *       - Roster Subscription
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Status retrieved successfully.
 */
router.get('/status', requireAuth, async (req, res) => {
    // DEFINITIVE FIX: Initialize Prisma Client inside the route handler.
    const prisma = getPrisma();
    
    if (!req.user || !req.user.id) {
        return res.status(200).json({ isSubscribed: false });
    }

    try {
        // Admins are always considered subscribed.
        if (['ADMIN', 'SYSTEM_ADMIN_LIVE'].includes(req.user.role)) {
            return res.status(200).json({ isSubscribed: true });
        }

        const subscription = await prisma.rosterSubscription.findFirst({
            where: {
                userId: req.user.id,
                status: 'ACTIVE',
            },
        });

        res.status(200).json({ isSubscribed: !!subscription });

    } catch (error) {
        console.error(`[ROSTER-STATUS] Error checking subscription status for user ${req.user.id}:`, error);
        res.status(500).json({ error: 'Failed to check subscription status.' });
    }
});

module.exports = router;
