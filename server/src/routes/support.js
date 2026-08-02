
const express = require('express');
const { PrismaClient } = require('../generated/client');
const { requireAuth } = require('../middleware');

const router = express.Router();
const prisma = new PrismaClient();

// POST a new support ticket
router.post('/', requireAuth, async (req, res) => {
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

// GET all support tickets (for admins) or user's own tickets
router.get('/', requireAuth, async (req, res) => {
  try {
    const whereClause = req.user.role === 'ADMIN'
      ? {}
      : { submittedById: req.user.id };

    const tickets = await prisma.supportTicket.findMany({
      where: whereClause,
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
    res.status(200).json(tickets);
  } catch (error) {
    console.error('Error fetching support tickets:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

module.exports = router;
