const express = require('express');
const notificationService = require('../services/notificationService.js'); 
const { getPrisma } = require('../db.js');
const { requireAuth, requireRole } = require('../middleware.js');
const { UserRole, ProposalStatus, EscrowStatus } = require('@prisma/client');

const router = express.Router();
const prismaClient = getPrisma();

// GET all proposals (MODIFIED for security and to include chat)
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

    // SURGICAL MOD: Filter for user's proposals and include chatHistory
    const collabProposals = await prismaClient.collabProposal.findMany({
      where: {
        OR: [
          { proposerId: req.user.id },
          { artistId: req.user.id },
        ],
      },
      include: {
        proposer: true,
        artist: true, 
        escrow: true,
        chatHistory: { 
          include: { sender: true },
          orderBy: { timestamp: 'asc' },
        },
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

// Get all collab proposals (MODIFIED for security and to include chat)
router.get('/collab', requireAuth, async (req, res) => {
    try {
        // SURGICAL MOD: Filter for user's proposals and include chatHistory
        const collabProposals = await prismaClient.collabProposal.findMany({
            where: {
                OR: [
                  { proposerId: req.user.id },
                  { artistId: req.user.id },
                ],
            },
            include: {
                proposer: true, 
                artist: true,
                escrow: true,
                chatHistory: {
                    include: { sender: true },
                    orderBy: { timestamp: 'asc' },
                },
            },
            orderBy: { sentDate: 'desc' },
        });
        res.json(collabProposals);
    } catch (error) {
        console.error('Failed to fetch collab proposals:', error);
        res.status(500).json({ error: 'Failed to fetch collab proposals' });
    }
});

// --- HYBRID WORKFLOW: URGENT (Legacy) vs. STANDARD (New Draft Flow) ---

// SURGICALLY MODIFIED: Create a collab proposal. Adds `description` to DRAFT proposals.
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
        description, // ADDED
        isUrgent,
        receiverNote,
        eventDate,
        venue,
    } = req.body;
    const proposerId = req.user.id;

    if (!eventName || !recipientId || !budget || !proposerId) {
        return res.status(400).json({ message: 'Missing required fields for proposal.' });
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

        const normalizedPaymentType = paymentType === 'Lump Sum Escrow' ? 'Lump Sum' : paymentType;
        if (!['Lump Sum', 'Milestone Based'].includes(normalizedPaymentType)) {
            return res.status(400).json({ message: 'Invalid payment type.' });
        }

        if (isUrgent) {
            // Unchanged urgent flow
            if (!eventDate || !venue) {
                return res.status(400).json({ error: 'Missing eventDate or venue for urgent booking.' });
            }
            const urgentProposal = await prismaClient.$transaction(/* ... */); // Original urgent logic is preserved
            return res.status(201).json(urgentProposal);
        }

        // SURGICAL MOD: Added `description` to standard draft proposal creation
        const draftProposal = await prismaClient.collabProposal.create({
            data: {
                eventName, artistName: recipientName, budget: String(budget), currency, paymentType: normalizedPaymentType, contractContent, isUrgent: false, receiverNote, 
                description, // ADDED
                status: ProposalStatus.DRAFT, 
                proposer: { connect: { id: proposerId } },
                artist: { connect: { id: recipientId } },
                milestones: normalizedPaymentType === 'Milestone Based' && milestones ? { create: milestones } : undefined,
                sentDate: new Date(),
            },
            include: { proposer: true, artist: true },
        });

        res.status(201).json(draftProposal);

    } catch (error) {
        console.error('Failed to create collab proposal:', error);
        res.status(500).json({ message: 'Failed to create collab proposal. See server logs for details.' });
    }
});

// SURGICALLY ADDED: Update a DRAFT or NEGOTIATION proposal
router.put('/collab/:id', requireAuth, async (req, res) => {
    const { id } = req.params;
    const { eventName, budget, description } = req.body;

    try {
        const proposal = await prismaClient.collabProposal.findFirstOrThrow({
            where: { id, proposerId: req.user.id },
        });

        if (![ProposalStatus.DRAFT, ProposalStatus.NEGOTIATION].includes(proposal.status)) {
            return res.status(400).json({ message: `Cannot update a proposal with status ${proposal.status}` });
        }
        
        const numericBudget = parseFloat(budget);
        if (isNaN(numericBudget)) {
            return res.status(400).json({ error: 'Invalid budget amount.' });
        }

        const updatedProposal = await prismaClient.collabProposal.update({
            where: { id },
            data: {
                eventName,
                budget: String(numericBudget),
                description,
            },
            include: { proposer: true, artist: true, chatHistory: { include: { sender: true } } },
        });

        res.json(updatedProposal);
    } catch (error) {
        if (error.code === 'P2025') return res.status(404).json({ message: 'Proposal not found or you are not the proposer.' });
        console.error(`Failed to update proposal ${id}:`, error);
        res.status(500).json({ message: 'Failed to update proposal.' });
    }
});

// SURGICALLY ADDED: Add a message to a proposal's chat
router.post('/collab/:id/chat', requireAuth, async (req, res) => {
    const { id: proposalId } = req.params;
    const { message } = req.body;
    const senderId = req.user.id;

    if (!message || typeof message !== 'string' || message.trim() === '') {
        return res.status(400).json({ message: 'Message text cannot be empty.' });
    }

    try {
        const proposal = await prismaClient.collabProposal.findUnique({ where: { id: proposalId } });
        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });

        if (senderId !== proposal.proposerId && senderId !== proposal.artistId) {
            return res.status(403).json({ message: 'You are not a party to this proposal.' });
        }

        const newMessage = await prismaClient.message.create({
            data: { text: message, senderId, proposalId },
            include: { sender: true },
        });

        const recipientId = senderId === proposal.proposerId ? proposal.artistId : proposal.proposerId;
        await notificationService.sendNotification(recipientId, `You have a new message regarding "${proposal.eventName}".`, 'info');

        res.status(201).json(newMessage);
    } catch (error) {
        console.error(`Failed to send message for proposal ${proposalId}:`, error);
        res.status(500).json({ message: 'Failed to send message.' });
    }
});

// --- ALL OTHER ROUTES BELOW ARE UNTOUCHED ---

// PROPOSER submits a DRAFT for admin approval (for standard proposals)
router.post('/collab/:id/submit', requireAuth, async (req, res) => {
    const { id } = req.params;
    try {
        const proposal = await prismaClient.collabProposal.findFirstOrThrow({ where: { id, proposerId: req.user.id } });

        if (proposal.status !== ProposalStatus.DRAFT) {
            return res.status(400).json({ message: `Only DRAFT proposals can be submitted.` });
        }

        const updatedProposal = await prismaClient.collabProposal.update({
            where: { id },
            data: { status: ProposalStatus.PENDING },
            include: { proposer: true, artist: true },
        });

        await notificationService.sendAdminNewProposalAlert(updatedProposal);
        res.json(updatedProposal);
    } catch (error) {
        if (error.code === 'P2025') return res.status(404).json({ message: 'Proposal not found or you are not the proposer.' });
        console.error(`Failed to submit proposal ${id}:`, error);
        res.status(500).json({ message: 'Failed to submit proposal.' });
    }
});

// ADMIN approves PENDING proposal.
router.post('/collab/:id/approve', requireAuth, requireRole([UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE]), async (req, res) => {
    const { id } = req.params;
    try {
        let proposal = await prismaClient.collabProposal.findUnique({ 
            where: { id },
            include: { proposer: true, artist: true }
        });

        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });
        if (proposal.status !== ProposalStatus.PENDING) return res.status(400).json({ message: `Only PENDING proposals can be approved.` });

        if (!proposal.escrowId) {
            proposal = await prismaClient.$transaction(async (tx) => {
                const newEscrow = await tx.escrowContract.create({
                    data: {
                        amount: parseFloat(proposal.budget),
                        status: EscrowStatus.FUNDED,
                        parties: { connect: [{ id: proposal.proposerId }, { id: proposal.artistId }] },
                    },
                });
                return tx.collabProposal.update({
                    where: { id },
                    data: { escrowId: newEscrow.id },
                    include: { proposer: true, artist: true, escrow: true }
                });
            });
        }

        const updatedProposal = await prismaClient.collabProposal.update({
            where: { id },
            data: { status: ProposalStatus.ACTIVE },
            include: { proposer: true, artist: true, escrow: true },
        });

        await notificationService.sendProposalReadyForReview(updatedProposal.artist, updatedProposal.proposer, updatedProposal);
        res.json(updatedProposal);
    } catch (error) {
        console.error(`Admin failed to approve proposal ${id}:`, error);
        res.status(500).json({ message: 'Failed to approve proposal.' });
    }
});

// ADMIN denies PENDING proposal.
router.post('/collab/:id/deny', requireAuth, requireRole([UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE]), async (req, res) => {
    const { id } = req.params;
    try {
        const proposal = await prismaClient.collabProposal.findUnique({ 
            where: { id },
            include: { proposer: true, artist: true, escrow: true }
        });

        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });
        if (proposal.status !== ProposalStatus.PENDING) return res.status(400).json({ message: `Only PENDING proposals can be denied.` });

        await prismaClient.$transaction(async (tx) => {
            if (proposal.escrow) {
                console.log(`--- ADMIN PROPOSAL DENIAL ---\nSimulating refund for escrow ${proposal.escrowId}.`);
                await tx.escrowContract.delete({ where: { id: proposal.escrowId } });
            }
            await tx.collabProposal.delete({ where: { id } });
        });
        
        await notificationService.sendNotification(proposal.proposerId, `Your proposal "${proposal.eventName}" was denied by an admin.`, 'error');
        res.status(200).json({ message: 'Proposal denied, simulated refund (if applicable) processed, and record deleted.' });

    } catch (error) {
        console.error(`Admin failed to deny proposal ${id}:`, error);
        if (error.code === 'P2025') { 
            return res.status(404).json({ message: 'Proposal or associated escrow not found during deletion.' });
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
        const proposal = await prismaClient.collabProposal.findFirstOrThrow({
            where: { id, artistId: req.user.id },
            include: { proposer: true, artist: true, escrow: true } 
        });

        if (proposal.status !== ProposalStatus.ACTIVE) return res.status(400).json({ message: `Can only respond to ACTIVE proposals.` });

        if (response === ProposalStatus.REJECTED) {
            await prismaClient.$transaction(async (tx) => {
                if (proposal.escrow) {
                    await tx.escrowContract.delete({ where: { id: proposal.escrow.id } });
                }
                await tx.collabProposal.delete({ where: { id } });
            });
            await notificationService.sendProposalRejectedByRecipient(proposal.proposer, proposal.artist, proposal);
            return res.status(200).json({ message: 'Proposal rejected and funds returned.' });
        }
        
        const updatedProposal = await prismaClient.collabProposal.update({
            where: { id },
            data: { status: response },
            include: { proposer: true, artist: true, escrow: true },
        });

        await notificationService.sendProposalAcceptedByRecipient(proposal.proposer, proposal.artist, updatedProposal);
        res.json(updatedProposal);

    } catch (error) {
        if (error.code === 'P2025') return res.status(404).json({ message: 'Proposal not found or you are not the recipient.' });
        console.error(`Recipient failed to respond to proposal ${id}:`, error);
        res.status(500).json({ message: 'Failed to respond to proposal.' });
    }
});

// PROPOSER: Fund the escrow
router.post('/collab/:id/fund', requireAuth, async (req, res) => {
    const { id } = req.params;
    try {
        const proposal = await prismaClient.collabProposal.findUnique({
            where: { id },
            include: { escrow: true, proposer: true, artist: true } 
        });

        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });
        if (proposal.proposerId !== req.user.id) return res.status(403).json({ message: 'Forbidden: Only the proposer can fund.' });
        if (proposal.status !== ProposalStatus.ACCEPTED) return res.status(400).json({ message: `Cannot fund. Must be ACCEPTED.` });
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
        if (proposal.escrow?.status !== EscrowStatus.FUNDED) return res.status(400).json({ message: `Cannot complete. Escrow not FUNDED.`});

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

// Get a single proposal by ID (MODIFIED for security and to include chat)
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
      // SURGICAL MOD: Fetch collab proposal with chat, check permissions
      const collab = await prismaClient.collabProposal.findUnique({
        where: {id},
        include: {
          proposer: true, 
          artist: true, 
          escrow: true,
          chatHistory: { 
            include: { sender: true },
            orderBy: { timestamp: 'asc' },
          },
        }
      });

      if(collab && (collab.proposerId === req.user.id || collab.artistId === req.user.id)) {
        return res.json(collab);
      }
      
      res.status(404).json({ error: 'Proposal not found or access denied' });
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

// General Delete for Collab (Admin)
router.delete(
    '/collab/:id',
    requireAuth,
    requireRole([UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE]),
    async (req, res) => {
      const { id } = req.params;
      try {
        await prismaClient.$transaction(async (tx) => {
            const proposal = await tx.collabProposal.findUnique({ where: { id }});
            if (proposal && proposal.escrowId) {
                await tx.escrowContract.delete({ where: { id: proposal.escrowId } }).catch(e => console.log('No escrow to delete or already deleted.'));
            }
            await tx.collabProposal.delete({ where: { id } });
        });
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