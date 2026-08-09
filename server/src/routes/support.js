
const express = require('express');
const { PrismaClient } = require('../generated/client');
const { requireAuth } = require('../middleware');

const router = express.Router();
const prisma = new PrismaClient();

// POST a new support ticket
router.post('/', requireAuth, async (req, res) => {
  // DIAGNOSTIC: Check if user object is missing after auth middleware.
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
    "Transaction": "TRANSACTION_ESCROW_ISSUE",
    "Proposal": "PROPOSAL_DISPUTE",
    "Payment": "PAYMENT_GATEWAY_FAILURE",
    "Technical": "PLATFORM_BUG_GLITCH",
    "Account": "ACCOUNT_VERIFICATION",
    "General": "GENERAL"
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

    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SYSTEM_ADMIN_LIVE';
    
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
