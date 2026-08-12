const express = require('express');
const { getPrisma } = require('../db'); // Correct: Use centralized prisma instance
const { requireAuth, requireRole } = require('../middleware');
const { UserRole, SupportTicketCategory } = require('@prisma/client');

const router = express.Router();
const prisma = getPrisma(); // Correct: Use centralized prisma instance

// --- NEW ENDPOINT: Fetch all Zero-Tolerance-Appeal tickets for Admin Moderation ---
router.get('/moderation-appeals', requireAuth, requireRole([UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE]), async (req, res) => {
    console.log("[Admin Moderation] Received request to fetch zero-tolerance appeal tickets.");
    try {
        const tickets = await prisma.supportTicket.findMany({
            where: {
                category: SupportTicketCategory.ZERO_TOLERANCE_APPEAL
            },
            orderBy: {
                createdAt: 'desc',
            },
            include: {
                submittedBy: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        status: true,
                    },
                },
            },
        });
        console.log(`[Admin Moderation] Found ${tickets.length} appeal tickets.`);
        res.status(200).json(tickets);
    } catch (error) {
        console.error('[Admin Moderation] Error fetching zero-tolerance appeal tickets:', error);
        res.status(500).json({ error: 'Failed to fetch moderation appeals. See server logs for details.' });
    }
});

// --- NEW ENDPOINT: Reject a Zero-Tolerance-Appeal ---
router.post('/appeals/:id/reject', requireAuth, requireRole([UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE]), async (req, res) => {
    const { id } = req.params;
    const adminId = req.user.id; // Get admin user ID for logging

    try {
        const originalTicket = await prisma.supportTicket.findUnique({
            where: { id },
        });

        if (!originalTicket) {
            return res.status(404).json({ error: 'Support ticket not found.' });
        }
        
        if (originalTicket.category !== SupportTicketCategory.ZERO_TOLERANCE_APPEAL) {
            return res.status(400).json({ error: 'This action is only for Zero Tolerance Appeals.' });
        }

        const updatedTicket = await prisma.supportTicket.update({
            where: { id },
            data: {
                status: 'CLOSED', // Set status to CLOSED
                description: originalTicket.description + `\n\n--- MODERATION ACTION ---\nAppeal rejected by administrator (ID: ${adminId}). The original flag stands.`,
            },
        });

        // TODO: Notify user of the decision

        res.status(200).json({ message: `Appeal ticket ${id} has been rejected and closed.`, ticket: updatedTicket });

    } catch (error) {
        console.error(`[Admin Moderation] Error rejecting appeal ${id}:`, error);
        res.status(500).json({ error: 'Failed to reject appeal. See server logs for details.' });
    }
});

// POST a new support ticket
router.post('/', requireAuth, async (req, res) => {
  if (!req.user || !req.user.id) {
      console.error('[SUPPORT_TICKET_ERROR] /api/support POST: req.user object is missing or malformed after requireAuth middleware.', { user: req.user });
      return res.status(401).json({ error: 'Authentication error: User could not be verified to create ticket.' });
  }

  const { subject, description, category, priority } = req.body;
  const submittedById = req.user.id;

  if (!subject || !description || !category || !priority) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  
  const categoryMapping = {
    "Transaction": SupportTicketCategory.TRANSACTION_ESCROW_ISSUE,
    "Proposal": SupportTicketCategory.PROPOSAL_DISPUTE,
    "Payment": SupportTicketCategory.PAYMENT_GATEWAY_FAILURE,
    "Technical": SupportTicketCategory.PLATFORM_BUG_GLITCH,
    "Account": SupportTicketCategory.ACCOUNT_VERIFICATION,
    "General": SupportTicketCategory.GENERAL,
    "Appeal": SupportTicketCategory.ZERO_TOLERANCE_APPEAL // Added mapping for appeals
  };

  const priorityMapping = {
    "Low": "LOW",
    "Medium": "MEDIUM",
    "High": "HIGH",
    "Critical": "URGENT"
  };

  const mappedCategory = categoryMapping[category];
  const mappedPriority = priorityMapping[priority];

  if (!mappedCategory || !mappedPriority) {
      return res.status(400).json({ error: 'Invalid category or priority provided.' });
  }

  try {
    const newTicket = await prisma.supportTicket.create({
      data: {
        subject,
        description,
        category: mappedCategory,
        priority: mappedPriority,
        submittedById,
        status: 'OPEN',
      },
      include: {
        submittedBy: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });
    res.status(201).json(newTicket);
  } catch (error) {
    console.error('Error creating support ticket:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET user's own support tickets
router.get('/mine', requireAuth, async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
        console.error('[SUPPORT_TICKET_ERROR] /api/support/mine GET: req.user object is missing or malformed after requireAuth middleware.', { user: req.user });
        return res.status(401).json({ error: "Authentication error: User could not be verified to fetch tickets." });
    }

    const tickets = await prisma.supportTicket.findMany({
      where: { submittedById: req.user.id },
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        submittedBy: {
          select: {
            name: true,
            email: true,
          },
        },
        assignedTo: {
          select: {
            name: true,
          },
        },
      },
    });
    res.status(200).json(tickets || []);
  } catch (error) {
    console.error("Error fetching user support tickets:", error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET all support tickets (for admins)
router.get('/', requireAuth, async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
        console.error('[SUPPORT_TICKET_ERROR] /api/support GET: req.user object is missing or malformed after requireAuth middleware.', { user: req.user });
        return res.status(401).json({ error: 'Authentication error: User could not be verified to fetch tickets.' });
    }

    const isAdmin = req.user.role === UserRole.ADMIN || req.user.role === UserRole.SYSTEM_ADMIN_LIVE;
    
    if (!isAdmin) {
        return res.status(403).json({ error: "Forbidden" });
    }

    const tickets = await prisma.supportTicket.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        submittedBy: {
          select: {
            name: true,
            email: true,
          },
        },
        assignedTo: {
          select: {
            name: true,
          },
        },
      },
    });
    res.status(200).json(tickets || []);
  } catch (error) {
    console.error('Error fetching support tickets:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

module.exports = router;
