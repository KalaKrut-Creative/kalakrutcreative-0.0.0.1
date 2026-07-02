const express = require('express');
const notificationService = require('../services/notificationService.js'); 
const { getPrisma } = require('../db.js');
const { requireAuth, requireRole } = require('../middleware.js');
const { UserRole } = require('@prisma/client');

const router = express.Router();
const prismaClient = getPrisma();

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@kalakrut.com';

// Get all proposals
router.get('/', requireAuth, async (req, res) => {
  try {
    const { kind } = req.query;

    if (kind === 'dao') {
      const daoProposals = await prismaClient.dAOProposal.findMany({
        include: { proposer: true },
        orderBy: { createdAt: 'desc' },
      });

      return res.json(
        daoProposals.map((proposal) => ({
          ...proposal,
          votesFor: 0,
          votesAgainst: 0,
          currentParticipation: 0,
          deadline: proposal.createdAt
            ? new Date(
                new Date(proposal.createdAt).getTime() + 7 * 24 * 60 * 60 * 1000
              ).toISOString()
            : null,
        }))
      );
    }

    const collabProposals = await prismaClient.collabProposal.findMany({
      include: { proposer: true },
    });

    const artistIds = [...new Set(collabProposals.map(p => p.artistId).filter(id => id))];

    const artists = await prismaClient.user.findMany({
      where: {
        id: { in: artistIds },
      },
      select: { id: true, name: true, avatar: true },
    });

    const artistMap = new Map(artists.map(a => [a.id, a]));

    const responseData = collabProposals.map(proposal => {
      const { proposer, artistId, eventName, sentDate, ...rest } = proposal;
      return {
        ...rest,
        title: eventName,       
        createdAt: sentDate,    
        from: proposer,          
        to: artistMap.get(artistId) || null, 
      };
    });

    res.json(responseData);

  } catch (error) {
    console.error("Failed to fetch and shape proposals:", error);
    res.status(500).json({ error: 'Failed to fetch proposals' });
  }
});


// Get all collab proposals
router.get('/collab', requireAuth, async (req, res) => {
    try {
        const collabProposals = await prismaClient.collabProposal.findMany({
            include: { proposer: true, escrow: true },
        });
        res.json(collabProposals);
    } catch (error) {
        console.error('Failed to fetch collab proposals:', error);
        res.status(500).json({ error: 'Failed to fetch collab proposals' });
    }
});

// Create a new collab proposal or urgent booking
router.post('/collab', requireAuth, async (req, res) => {
    const {
        eventName,
        artistId,
        artistName,
        budget,
        currency,
        paymentType,
        milestones, 
        contractContent,
        isUrgent,
        receiverNote,
        eventDate,
        venue,
    } = req.body;
    const proposerId = req.user.id;

    if (!eventName || !artistId || !budget || !proposerId) {
        return res.status(400).json({ error: 'Missing required fields for proposal.', message: 'Missing required fields for proposal.' });
    }

    try {
        const numericBudget = parseFloat(budget);
        if (isNaN(numericBudget)) {
            return res.status(400).json({ error: 'Invalid budget amount.' });
        }

        const artist = await prismaClient.user.findUnique({ where: { id: artistId } });
        const proposer = await prismaClient.user.findUnique({ where: { id: proposerId } });

        if (!artist || !proposer) {
            return res.status(404).json({ error: 'Artist or proposer not found.' });
        }

        if (isUrgent) {
            if (!eventDate || !venue) {
                return res.status(400).json({ error: 'Missing eventDate or venue for urgent booking.' });
            }

            const newUrgentBooking = await prismaClient.urgentBooking.create({
                data: {
                    artistName,
                    eventType: eventName,
                    eventDate: new Date(eventDate),
                    venue,
                    budget: numericBudget,
                    message: receiverNote,
                    user: { connect: { id: proposerId } },
                },
                include: { user: true },
            });

            await notificationService.sendUrgentBookingRequestReceived(artist, proposer, newUrgentBooking);

            return res.status(201).json(newUrgentBooking);
        }

        const normalizedPaymentType = paymentType === 'Lump Sum Escrow' ? 'Lump Sum' : paymentType;
        if (!['Lump Sum', 'Milestone Based'].includes(normalizedPaymentType)) {
            return res.status(400).json({ error: 'Invalid payment type.', message: 'Invalid payment type.' });
        }

        const proposalData = {
            eventName,
            artistId,
            artistName,
            budget, 
            currency,
            paymentType: normalizedPaymentType,
            contractContent,
            isUrgent: String(isUrgent),
            receiverNote,
            status: 'Pending',
            proposer: { connect: { id: proposerId } },
        };

        if (normalizedPaymentType === 'Milestone Based' && milestones && milestones.length > 0) {
            proposalData.milestones = milestones;
        }

        let newCollabProposal;
        if (normalizedPaymentType === 'Lump Sum') {
            newCollabProposal = await prismaClient.$transaction(async (tx) => {
                const newEscrow = await tx.escrowContract.create({
                    data: {
                        status: 'CREATED',
                        amount: numericBudget,
                        parties: {
                            connect: [{ id: proposerId }, { id: artistId }],
                        },
                    },
                });

                const proposal = await tx.collabProposal.create({
                    data: {
                        ...proposalData,
                        escrow: { connect: { id: newEscrow.id } },
                    },
                    include: { proposer: true, escrow: true },
                });

                return proposal;
            });
        } else {
            newCollabProposal = await prismaClient.collabProposal.create({
                data: proposalData,
                include: { proposer: true },
            });
        }

        await notificationService.sendProposalSubmissionConfirmation(proposer, newCollabProposal)
        
        res.status(201).json(newCollabProposal);

    } catch (error) {
        console.error('Failed to create collab proposal:', error);
        res.status(500).json({ error: 'Failed to create collab proposal. See server logs for details.', message: 'Failed to create collab proposal. See server logs for details.' });
    }
});


// NEW: Admin endpoint to update the status of a collab proposal
router.put('/collab/:id/status', requireAuth, requireRole(UserRole.ADMIN), async (req, res) => {
    const { id } = req.params;
    const { status } = req.body; 

    if (!status || !['Approved', 'Rejected'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status provided. Must be "Approved" or "Rejected".' });
    }

    try {
        
        const updatedProposal = await prismaClient.collabProposal.update({
            where: { id },
            data: { status },
            include: { proposer: true, escrow: true },
        });
        
        if (updatedProposal.proposer) {
            if (status === 'Approved') {
                await notificationService.sendProposalApproved(updatedProposal.proposer, updatedProposal);
            } else if (status === 'Rejected') {
                await notificationService.sendProposalRejected(updatedProposal.proposer, updatedProposal);
            }
        }
        
        res.json(updatedProposal);
    } catch (error) {
        console.error(`Failed to update proposal ${id}:`, error);
        if (error.code === 'P2025') { 
            return res.status(404).json({ error: 'Proposal not found.' });
        }
        res.status(500).json({ error: 'Failed to update proposal status.' });
    }
});


// Get a single proposal by ID
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const proposal = await prismaClient.dAOProposal.findUnique({ 
      where: { id },
      include: { proposer: true },
    });
    if (proposal) {
      res.json(proposal);
    } else {
      res.status(404).json({ error: 'Proposal not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch proposal' });
  }
});

// Create a new proposal
router.post('/', requireAuth, async (req, res) => {
  const { title, description, status } = req.body;
  const proposerId = req.user.id;
  try {

    const proposer = await prismaClient.user.findUnique({ where: { id: proposerId } });
    if (!proposer) {
        return res.status(404).json({ error: 'Proposer not found.' });
    }

    const newProposal = await prismaClient.dAOProposal.create({ 
      data: {
        title,
        description,
        status,
        proposerId,
      },
      include: { proposer: true },
    });

    await notificationService.sendDaoProposalSubmitted(proposer, newProposal);

    res.status(201).json(newProposal);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create proposal' });
  }
});

// Update a proposal
router.put('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { title, description, status } = req.body;
  try {
    const proposal = await prismaClient.dAOProposal.findUnique({ where: { id } });
    if (!proposal) {
        return res.status(404).json({ error: 'Proposal not found' });
    }
    if (proposal.proposerId !== req.user.id && req.user.role !== UserRole.ADMIN) {
        return res.status(403).json({ error: 'Forbidden: You do not have permission to update this proposal.' });
    }

    const updatedProposal = await prismaClient.dAOProposal.update({ 
      where: { id },
      data: {
        title,
        description,
        status,
      },
      include: { proposer: true },
    });

    if (updatedProposal.proposer && status) {
        await notificationService.sendDaoProposalResult(updatedProposal.proposer, updatedProposal)
    }

    res.json(updatedProposal);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Proposal not found' });
    }
    res.status(500).json({ error: 'Failed to update proposal' });
  }
});

// Delete a proposal
router.delete('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const proposal = await prismaClient.dAOProposal.findUnique({ where: { id } });
    if (!proposal) {
        return res.status(404).json({ error: 'Proposal not found' });
    }
    if (proposal.proposerId !== req.user.id && req.user.role !== UserRole.ADMIN) {
        return res.status(403).json({ error: 'Forbidden: You do not have permission to delete this proposal.' });
    }
    await prismaClient.dAOProposal.delete({ 
      where: { id },
    });
    res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Proposal not found' });
    }
    res.status(500).json({ error: 'Failed to delete proposal' });
  }
});

module.exports = router;
