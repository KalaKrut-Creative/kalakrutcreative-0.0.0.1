const express = require('express');
const { getPrisma } = require('../db');
const { requireAuth, requireRole } = require('../middleware');
const { UserRole, ModerationAppealStatus, UserStatus } = require('@prisma/client');

const router = express.Router();
const prisma = getPrisma();

// 1. POST: User submits a new moderation appeal
router.post('/', requireAuth, async (req, res) => {
    const { reason } = req.body;
    const userId = req.user.id;

    if (!reason) {
        return res.status(400).json({ error: 'A reason is required to submit an appeal.' });
    }

    try {
        // Check if user is actually suspended
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (user.status !== UserStatus.SUSPENDED) {
            return res.status(400).json({ error: 'Only suspended users can submit an appeal.' });
        }

        // Check for an existing pending appeal
        const existingAppeal = await prisma.moderationAppeal.findFirst({
            where: {
                userId: userId,
                status: ModerationAppealStatus.PENDING
            }
        });

        if (existingAppeal) {
            return res.status(400).json({ error: 'You already have a pending appeal. Please wait for it to be reviewed.' });
        }

        const newAppeal = await prisma.moderationAppeal.create({
            data: {
                userId: userId,
                reason: reason,
                status: ModerationAppealStatus.PENDING,
            }
        });

        // TODO: Could add a notification to admins here

        res.status(201).json({ message: 'Your appeal has been submitted and will be reviewed by an administrator.', appeal: newAppeal });

    } catch (error) {
        console.error('Error submitting moderation appeal:', error);
        res.status(500).json({ error: 'Failed to submit appeal. See server logs for details.' });
    }
});

// 2. GET: Admin fetches all PENDING moderation appeals
router.get('/', requireAuth, requireRole([UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE]), async (req, res) => {
    try {
        const pendingAppeals = await prisma.moderationAppeal.findMany({
            where: {
                status: ModerationAppealStatus.PENDING
            },
            orderBy: {
                createdAt: 'asc',
            },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        status: true,
                    },
                },
            },
        });
        res.status(200).json(pendingAppeals);
    } catch (error) {
        console.error('Error fetching pending moderation appeals:', error);
        res.status(500).json({ error: 'Failed to fetch pending appeals. See server logs for details.' });
    }
});

// 3. POST: Admin approves an appeal
router.post('/:id/approve', requireAuth, requireRole([UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE]), async (req, res) => {
    const { id } = req.params;
    const reviewerId = req.user.id;

    try {
        const appeal = await prisma.moderationAppeal.findUnique({ where: { id } });

        if (!appeal || appeal.status !== ModerationAppealStatus.PENDING) {
            return res.status(404).json({ error: 'No pending appeal found with this ID.' });
        }

        const [updatedAppeal, updatedUser] = await prisma.$transaction([
            prisma.moderationAppeal.update({
                where: { id },
                data: {
                    status: ModerationAppealStatus.APPROVED,
                    reviewedAt: new Date(),
                    reviewerId: reviewerId,
                    reviewNotes: 'User account reinstated following appeal.'
                }
            }),
            prisma.user.update({
                where: { id: appeal.userId },
                data: {
                    status: UserStatus.ACTIVE
                }
            })
        ]);

        // TODO: Notify user that their appeal was approved

        res.status(200).json({ message: `Appeal approved. User ${updatedUser.name} has been unsuspended.`, appeal: updatedAppeal });

    } catch (error) {
        console.error('Error approving moderation appeal:', error);
        res.status(500).json({ error: 'Failed to approve appeal. See server logs for details.' });
    }
});

// 4. POST: Admin rejects an appeal
router.post('/:id/reject', requireAuth, requireRole([UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE]), async (req, res) => {
    const { id } = req.params;
    const { reviewNotes } = req.body;
    const reviewerId = req.user.id;

    if (!reviewNotes) {
        return res.status(400).json({ error: 'Review notes are required to reject an appeal.' });
    }

    try {
        const appeal = await prisma.moderationAppeal.findUnique({ where: { id } });

        if (!appeal || appeal.status !== ModerationAppealStatus.PENDING) {
            return res.status(404).json({ error: 'No pending appeal found with this ID.' });
        }

        const updatedAppeal = await prisma.moderationAppeal.update({
            where: { id },
            data: {
                status: ModerationAppealStatus.REJECTED,
                reviewedAt: new Date(),
                reviewerId: reviewerId,
                reviewNotes: reviewNotes,
            }
        });

        // The user remains suspended
        // TODO: Notify user that their appeal was rejected

        res.status(200).json({ message: 'Appeal rejected. The user remains suspended.', appeal: updatedAppeal });

    } catch (error) {
        console.error('Error rejecting moderation appeal:', error);
        res.status(500).json({ error: 'Failed to reject appeal. See server logs for details.' });
    }
});

module.exports = router;
