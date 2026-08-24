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

    const collabProposals = await prismaClient.collabProposal.findMany({
      include: {
        proposer: true,
        artist: true, 
      },
    });

    const responseData = collabProposals.map(proposal => {
      const { proposer, artist, eventName, sentDate, ...rest } = proposal;
      return {
        ...rest,
        title: eventName,       
        createdAt: sentDate,    
        from: proposer,          
        to: artist, 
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

// Create a new collab proposal
router.post('/collab', requireAuth, async (req, res) => {
    const {
        eventName,
        artistId: recipientId,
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

        const proposalData = {
            eventName,
            artistName: recipientName, 
            budget: String(budget), 
            currency,
            paymentType: normalizedPaymentType,
            contractContent,
            isUrgent: String(isUrgent),
            receiverNote,
            status: ProposalStatus.PENDING,
            proposer: { connect: { id: proposerId } },
            artist: { connect: { id: recipientId } },
        };

        if (normalizedPaymentType === 'Milestone Based' && milestones && milestones.length > 0) {
            proposalData.milestones = milestones;
        }

        let newCollabProposal;
        if (normalizedPaymentType === 'Lump Sum') {
            newCollabProposal = await prismaClient.$transaction(async (tx) => {
                const newEscrow = await tx.escrowContract.create({
                    data: {
                        status: EscrowStatus.FUNDED, // Mark as funded on creation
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

// ADMIN: Approve a PENDING proposal to make it ACTIVE
router.post('/collab/:id/approve', requireAuth, requireRole([UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE]), async (req, res) => {
    const { id } = req.params;
    try {
        const proposal = await prismaClient.collabProposal.findUnique({ 
            where: { id },
            include: { proposer: true, artist: true }
        });

        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });
        if (proposal.status !== ProposalStatus.PENDING) return res.status(400).json({ message: `Only PENDING proposals can be approved. Current status: ${proposal.status}.` });

        const updatedProposal = await prismaClient.collabProposal.update({
            where: { id },
            data: { status: ProposalStatus.ACTIVE },
            include: { proposer: true, artist: true },
        });

        try {
          await notificationService.sendProposalReadyForReview(updatedProposal.artist, updatedProposal.proposer, updatedProposal);
        } catch (notificationError) {
            console.error(`[Notification] Failed to send approval notification for ${id}:`, notificationError);
        }
        
        res.json(updatedProposal);
    } catch (error) {
        console.error(`Admin failed to approve proposal ${id}:`, error);
        res.status(500).json({ message: 'Failed to approve proposal.' });
    }
});

// ADMIN: Deny a PENDING proposal, triggering a simulated refund and deletion
router.post('/collab/:id/deny', requireAuth, requireRole([UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE]), async (req, res) => {
    const { id } = req.params;
    try {
        const proposal = await prismaClient.collabProposal.findUnique({ 
            where: { id },
            include: { proposer: true, artist: true, escrow: true }
        });

        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });
        if (proposal.status !== ProposalStatus.PENDING) return res.status(400).json({ message: `Only PENDING proposals can be denied. Current status: ${proposal.status}.` });

        await prismaClient.$transaction(async (tx) => {
            if (proposal.escrow) {
                console.log(`
--- ADMIN PROPOSAL DENIAL ---
Proposal ID: ${id}
Action: Denied by Admin.
Outcome: Simulating refund and deleting records.
---------------------------------
Proposer: ${proposal.proposer.name} (${proposal.proposer.email})
Amount: ${proposal.escrow.amount} ${proposal.currency}
Refund Target: PayPal Sandbox user sb-t3fvm51939071@personal.example.com
Platform Account: 467733 (Sandbox)
--- END OF LOG ---
                `);
                
                await tx.escrowContract.delete({ where: { id: proposal.escrowId } });
            }
    
            await tx.collabProposal.delete({ where: { id } });

            if (proposal.proposer && proposal.artist) {
                try {
                    await notificationService.sendProposalRejectedByRecipient(proposal.proposer, proposal.artist, proposal);
                } catch (notificationError) {
                    console.error(`[Notification] Failed to send denial notification for ${id}:`, notificationError);
                }
            }
        });
        
        res.status(200).json({ message: 'Proposal denied, simulated refund processed, and record deleted successfully.' });

    } catch (error) {
        console.error(`Admin failed to deny proposal ${id}:`, error);
        if (error.code === 'P2025') { 
            return res.status(404).json({ message: 'Proposal or associated Escrow not found.' });
        }
        res.status(500).json({ message: 'Failed to deny proposal.' });
    }
});

// RECIPIENT: Respond (ACCEPT/REJECT) to an ACTIVE proposal
router.post('/collab/:id/respond', requireAuth, async (req, res) => {
    const { id } = req.params;
    const { response } = req.body; // 'ACCEPTED' or 'REJECTED'
    
    if (![ProposalStatus.ACCEPTED, ProposalStatus.REJECTED].includes(response)) {
        return res.status(400).json({ message: 'Invalid response. Must be "ACCEPTED" or "REJECTED".' });
    }

    try {
        const proposal = await prismaClient.collabProposal.findUnique({
            where: { id },
            include: { proposer: true, artist: true } 
        });

        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });
        if (proposal.artistId !== req.user.id) return res.status(403).json({ message: 'Forbidden: Only the recipient can respond.' });
        if (proposal.status !== ProposalStatus.ACTIVE) return res.status(400).json({ message: `Can only respond to ACTIVE proposals. Status: ${proposal.status}.` });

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

// PROPOSER: Fund the escrow (LOGICALLY REDUNDANT, KEPT FOR POTENTIAL FUTURE USE)
router.post('/collab/:id/fund', requireAuth, async (req, res) => {
    const { id } = req.params;
    try {
        const proposal = await prismaClient.collabProposal.findUnique({
            where: { id },
            include: { escrow: true, proposer: true, artist: true } 
        });

        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });
        if (proposal.proposerId !== req.user.id) return res.status(403).json({ message: 'Forbidden: Only the proposer can fund.' });
        if (proposal.status !== ProposalStatus.ACCEPTED) return res.status(400).json({ message: `Cannot fund. Must be ACCEPTED. Status: ${proposal.status}.` });
        if (!proposal.escrowId || proposal.escrow?.status !== EscrowStatus.CREATED) return res.status(400).json({ message: `Escrow cannot be funded. Status is ${proposal.escrow?.status}.`});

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

// PROPOSER: Mark work as complete and release funds
router.post('/collab/:id/complete', requireAuth, async (req, res) => {
    const { id } = req.params;
    try {
        const proposal = await prismaClient.collabProposal.findUnique({
            where: { id },
            include: { escrow: true, proposer: true, artist: true } 
        });

        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });
        if (proposal.proposerId !== req.user.id) return res.status(403).json({ message: 'Forbidden: Only the proposer can complete.' });
        if (proposal.escrow?.status !== EscrowStatus.FUNDED) return res.status(400).json({ message: `Cannot complete. Escrow not FUNDED. Status: ${proposal.escrow?.status}.`});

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
        console.error(`Proposer failed to complete agreement for ${id}:`, error);
        res.status(500).json({ message: 'Failed to complete agreement.' });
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

// Create a new proposal (DAO)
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

// Update a proposal (DAO)
router.put('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { title, description, status } = req.body;
  try {
    const proposal = await prismaClient.dAOProposal.findUnique({ where: { id } });
    if (!proposal) {
        return res.status(404).json({ error: 'Proposal not found' });
    }
    if (proposal.proposerId !== req.user.id && req.user.role !== UserRole.ADMIN) {
        return res.status(403).json({ error: 'Forbidden' });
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

router.delete(
    '/collab/:id',
    requireAuth,
    requireRole([UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE]),
    async (req, res) => {
      const { id } = req.params;
      try {
        await prismaClient.collabProposal.delete({ where: { id } });
        res.status(204).send();
      } catch (error) {
        console.error(`Failed to delete proposal ${id}:`, error);
        if (error.code === 'P2025') {
          return res.status(404).json({ message: 'Proposal not found' });
        }
        res.status(500).json({ message: 'Failed to delete proposal' });
      }
    }
  );

// Delete a proposal (DAO)
router.delete('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const proposal = await prismaClient.dAOProposal.findUnique({ where: { id } });
    if (!proposal) {
        return res.status(404).json({ error: 'Proposal not found' });
    }
    if (proposal.proposerId !== req.user.id && req.user.role !== UserRole.ADMIN) {
        return res.status(403).json({ error: 'Forbidden' });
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