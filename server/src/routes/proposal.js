const express = require('express');
const notificationService = require('../services/notificationService.js'); 
const { getPrisma } = require('../db.js');
const { requireAuth, requireRole } = require('../middleware.js');
const { UserRole, ProposalStatus, EscrowStatus } = require('@prisma/client');

const router = express.Router();
const prismaClient = getPrisma();

// GET all proposals (MODIFIED for consistency and correctness)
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

    // SURGICAL FIX: Include the 'artist' relation directly to be efficient and correct.
    const collabProposals = await prismaClient.collabProposal.findMany({
      include: {
        proposer: true,
        artist: true, // This is the relation to the User model for the recipient
      },
    });

    const responseData = collabProposals.map(proposal => {
      const { proposer, artist, eventName, sentDate, ...rest } = proposal;
      return {
        ...rest,
        title: eventName,       
        createdAt: sentDate,    
        from: proposer,          
        to: artist, // The 'artist' field holds the recipient user object
      };
    });

    res.json(responseData);

  } catch (error) {
    console.error("Failed to fetch and shape proposals:", error);
    res.status(500).json({ error: 'Failed to fetch proposals' });
  }
});

// Get all collab proposals (NO CHANGE)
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

// Create a new collab proposal (SURGICALLY MODIFIED to connect relations correctly)
router.post('/collab', requireAuth, async (req, res) => {
    const {
        eventName,
        artistId: recipientId, // The frontend sends artistId, we map it to recipientId
        artistName: recipientName,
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

    if (!eventName || !recipientId || !budget || !proposerId) {
        return res.status(400).json({ error: 'Missing required fields for proposal.', message: 'Missing required fields for proposal.' });
    }

    try {
        const numericBudget = parseFloat(budget);
        if (isNaN(numericBudget)) {
            return res.status(400).json({ error: 'Invalid budget amount.' });
        }

        const recipient = await prismaClient.user.findUnique({ where: { id: recipientId } });
        const proposer = await prismaClient.user.findUnique({ where: { id: proposerId } });

        if (!recipient || !proposer) {
            return res.status(404).json({ error: 'Recipient or proposer not found.' });
        }

        if (isUrgent) {
            if (!eventDate || !venue) {
                return res.status(400).json({ error: 'Missing eventDate or venue for urgent booking.' });
            }
            const newUrgentBooking = await prismaClient.urgentBooking.create({
                data: {
                    artistName: recipientName,
                    eventType: eventName,
                    eventDate: new Date(eventDate),
                    venue,
                    budget: numericBudget,
                    message: receiverNote,
                    user: { connect: { id: proposerId } },
                },
                include: { user: true },
            });
            await notificationService.sendUrgentBookingSubmitted(proposer, recipient);
            await notificationService.sendUrgentBookingRequestReceived(recipient, proposer, newUrgentBooking);
            return res.status(201).json(newUrgentBooking);
        }

        const normalizedPaymentType = paymentType === 'Lump Sum Escrow' ? 'Lump Sum' : paymentType;
        if (!['Lump Sum', 'Milestone Based'].includes(normalizedPaymentType)) {
            return res.status(400).json({ error: 'Invalid payment type.', message: 'Invalid payment type.' });
        }

        // SURGICAL FIX: Connect the 'artist' relation instead of setting artistId directly.
        // This resolves the "Argument 'artist' is missing" error.
        const proposalData = {
            eventName,
            artistName: recipientName, // Keep this for display name consistency
            budget: numericBudget, 
            currency,
            paymentType: normalizedPaymentType,
            contractContent,
            isUrgent: String(isUrgent),
            receiverNote,
            status: ProposalStatus.PENDING,
            proposer: { connect: { id: proposerId } },
            artist: { connect: { id: recipientId } }, // This is the crucial fix
        };

        if (normalizedPaymentType === 'Milestone Based' && milestones && milestones.length > 0) {
            proposalData.milestones = milestones;
        }

        let newCollabProposal;
        if (normalizedPaymentType === 'Lump Sum') {
            newCollabProposal = await prismaClient.$transaction(async (tx) => {
                const newEscrow = await tx.escrowContract.create({
                    data: {
                        status: EscrowStatus.CREATED,
                        amount: numericBudget,
                        parties: {
                            connect: [{ id: proposerId }, { id: recipientId }],
                        },
                    },
                });

                const proposal = await tx.collabProposal.create({
                    data: {
                        ...proposalData,
                        escrow: { connect: { id: newEscrow.id } },
                    },
                    include: { proposer: true, artist: true, escrow: true },
                });

                return proposal;
            });
        } else {
            newCollabProposal = await prismaClient.collabProposal.create({
                data: proposalData,
                include: { proposer: true, artist: true },
            });
        }

        await notificationService.sendProposalSubmissionConfirmation(proposer, newCollabProposal);
        await notificationService.sendAdminNewProposalAlert(newCollabProposal);
        
        res.status(201).json(newCollabProposal);

    } catch (error) {
        console.error('Failed to create collab proposal:', error);
        res.status(500).json({ error: 'Failed to create collab proposal. See server logs for details.', message: 'Failed to create collab proposal. See server logs for details.' });
    }
});


// --- ADDITIVE, PRECISE AND SURGICAL FIX: ADDING NEW ENDPOINTS FOR WORKFLOW ---

// 1. ADMIN: Approve a PENDING proposal to make it ACTIVE
router.post('/collab/:id/approve', requireAuth, requireRole([UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE]), async (req, res) => {
    const { id } = req.params;
    try {
        const proposal = await prismaClient.collabProposal.findUnique({ 
            where: { id },
            include: { proposer: true, artist: true } // Use 'artist' for recipient
        });

        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });
        if (proposal.status !== ProposalStatus.PENDING) return res.status(400).json({ message: `Only PENDING proposals can be approved. Current status: ${proposal.status}.` });

        const updatedProposal = await prismaClient.collabProposal.update({
            where: { id },
            data: { status: ProposalStatus.ACTIVE },
            include: { proposer: true, artist: true },
        });

        await notificationService.sendProposalReadyForReview(updatedProposal.artist, updatedProposal.proposer, updatedProposal);
        res.json(updatedProposal);
    } catch (error) {
        console.error(`Admin failed to approve proposal ${id}:`, error);
        res.status(500).json({ message: 'Failed to approve proposal.' });
    }
});

// 2. RECIPIENT: Respond (ACCEPT/REJECT) to an ACTIVE proposal
router.post('/collab/:id/respond', requireAuth, async (req, res) => {
    const { id } = req.params;
    const { response } = req.body; // 'ACCEPTED' or 'REJECTED'
    
    if (![ProposalStatus.ACCEPTED, ProposalStatus.REJECTED].includes(response)) {
        return res.status(400).json({ message: 'Invalid response. Must be "ACCEPTED" or "REJECTED".' });
    }

    try {
        const proposal = await prismaClient.collabProposal.findUnique({
            where: { id },
            include: { proposer: true, artist: true } // Use 'artist' for recipient
        });

        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });
        if (proposal.artistId !== req.user.id) return res.status(403).json({ message: 'Forbidden: Only the recipient can respond to this proposal.' });
        if (proposal.status !== ProposalStatus.ACTIVE) return res.status(400).json({ message: `Can only respond to ACTIVE proposals. Current status: ${proposal.status}.` });

        const updatedProposal = await prismaClient.collabProposal.update({
            where: { id },
            data: { status: response },
            include: { proposer: true, artist: true },
        });

        if (response === ProposalStatus.ACCEPTED) {
            await notificationService.sendProposalAcceptedByRecipient(proposal.proposer, proposal.artist, updatedProposal);
        } else {
            await notificationService.sendProposalRejectedByRecipient(proposal.proposer, proposal.artist, updatedProposal);
        }

        res.json(updatedProposal);
    } catch (error) {
        console.error(`Recipient failed to respond to proposal ${id}:`, error);
        res.status(500).json({ message: 'Failed to respond to proposal.' });
    }
});

// 3. PROPOSER: Fund the escrow for an ACCEPTED proposal
router.post('/collab/:id/fund', requireAuth, async (req, res) => {
    const { id } = req.params;
    try {
        const proposal = await prismaClient.collabProposal.findUnique({
            where: { id },
            include: { escrow: true, proposer: true, artist: true } // Use 'artist' for recipient
        });

        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });
        if (proposal.proposerId !== req.user.id) return res.status(403).json({ message: 'Forbidden: Only the proposer can fund the escrow.' });
        if (proposal.status !== ProposalStatus.ACCEPTED) return res.status(400).json({ message: `Cannot fund escrow. Proposal must be ACCEPTED. Current status: ${proposal.status}.` });
        if (!proposal.escrowId || proposal.escrow?.status !== EscrowStatus.CREATED) return res.status(400).json({ message: `Escrow cannot be funded. Current status is ${proposal.escrow?.status}.`});

        const updatedEscrow = await prismaClient.escrowContract.update({
            where: { id: proposal.escrowId },
            data: { status: EscrowStatus.FUNDED },
        });

        await notificationService.sendEscrowFunded(proposal.artist, proposal.proposer, proposal);
        res.json({ message: 'Escrow funded successfully.', escrow: updatedEscrow });
    } catch (error) {
        console.error(`Proposer failed to fund escrow for proposal ${id}:`, error);
        res.status(500).json({ message: 'Failed to fund escrow.' });
    }
});

// 4. PROPOSER: Mark work as complete and release funds
router.post('/collab/:id/complete', requireAuth, async (req, res) => {
    const { id } = req.params;
    try {
        const proposal = await prismaClient.collabProposal.findUnique({
            where: { id },
            include: { escrow: true, proposer: true, artist: true } // Use 'artist' for recipient
        });

        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });
        if (proposal.proposerId !== req.user.id) return res.status(403).json({ message: 'Forbidden: Only the proposer can complete the agreement.' });
        if (proposal.escrow?.status !== EscrowStatus.FUNDED) return res.status(400).json({ message: `Cannot complete agreement. Escrow is not FUNDED. Current status: ${proposal.escrow?.status}.`});

        const [updatedProposal, updatedEscrow] = await prismaClient.$transaction([
            prismaClient.collabProposal.update({
                where: { id },
                data: { status: ProposalStatus.EXECUTED },
            }),
            prismaClient.escrowContract.update({
                where: { id: proposal.escrowId },
                data: { status: EscrowStatus.RELEASED },
            })
        ]);
        
        await notificationService.sendPaymentReleased(proposal.artist, proposal.proposer, proposal);

        res.json({ message: 'Agreement completed and funds released.', proposal: updatedProposal, escrow: updatedEscrow });
    } catch (error) {
        console.error(`Proposer failed to complete agreement for proposal ${id}:`, error);
        res.status(500).json({ message: 'Failed to complete agreement.' });
    }
});


// Get a single proposal by ID (NO CHANGE)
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

// Create a new proposal (NO CHANGE - This is for DAO Proposals)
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

// Update a proposal (NO CHANGE - This is for DAO Proposals)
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

// Delete a proposal (NO CHANGE - This is for DAO Proposals)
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
