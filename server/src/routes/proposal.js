const express = require('express');
const { getPrisma } = require('../db.js');
const { requireAuth, requireRole } = require('../middleware.js');
const { UserRole, ProposalStatus, EscrowStatus } = require('@prisma/client');
const notificationService = require('../services/notificationService.js');
const multer = require('multer');
const { Storage } = require('@google-cloud/storage');

const router = express.Router();
const prismaClient = getPrisma();
const storage = new Storage();
const bucketName = 'kalakrut-proposal-submissions'; // Using the dedicated bucket as specified.

const multerStorage = multer.memoryStorage();
const upload = multer({
  storage: multerStorage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100 MB
  },
});

router.post('/collab/upload-work', requireAuth, upload.single('workFile'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded.' });
  }

  try {
    const { v4: uuidv4 } = await import('uuid'); 
    const bucket = storage.bucket(bucketName);
    const uniqueFilename = `${uuidv4()}-${req.file.originalname.replace(/\s+/g, '_')}`;
    const blob = bucket.file(`proposal-work-submits/${uniqueFilename}`);
    
    const blobStream = blob.createWriteStream({ resumable: false });

    blobStream.on('error', (err) => {
      console.error('GCS Upload Stream Error:', err);
      res.status(500).json({ error: 'Failed to upload file to storage.' });
    });

    blobStream.on('finish', () => {
      const publicUrl = `https://storage.googleapis.com/${bucketName}/${blob.name}`;
      res.status(200).json({ submittedWorkLink: publicUrl });
    });

    blobStream.end(req.file.buffer);

  } catch (error) {
    console.error('Error in file upload endpoint:', error);
    res.status(500).json({ error: 'A server error occurred during file upload.' });
  }
});


// Returns ONLY collab proposals. For general use and the main "Proposals" dashboard.
router.get('/', requireAuth, async (req, res) => {
  try {
    const isAdmin = req.user.role === UserRole.ADMIN || req.user.role === UserRole.SYSTEM_ADMIN_LIVE;
    const where = isAdmin
        ? {}
        : { OR: [{ proposerId: req.user.id }, { artistId: req.user.id }] };

    const collabProposals = await prismaClient.collabProposal.findMany({
        where,
        include: {
            proposer: true, 
            artist: true,
            escrow: true,
            submittedWork: true, // FIX: Ensure submitted work is included for visibility
            chatHistory: {
                include: { sender: true },
                orderBy: { timestamp: 'asc' },
            },
        },
        orderBy: { sentDate: 'desc' },
    });
    res.json(collabProposals.map(p => ({ ...p, type: 'COLLAB' })));
  } catch (error) {
    console.error("Failed to fetch collab proposals:", error);
    res.status(500).json({ error: 'Failed to fetch collab proposals' });
  }
});

// Returns ONLY DAO proposals. For the "DAO Proposals" dashboard.
router.get('/dao', requireAuth, requireRole([UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE, UserRole.DAO_MEMBER, UserRole.DAO_GOVERNOR]), async (req, res) => {
    try {
        const daoProposals = await prismaClient.dAOProposal.findMany({
            include: { proposer: true, votes: true },
            orderBy: { createdAt: 'desc' },
        });
        res.json(daoProposals);
    } catch (error) {
        console.error('Failed to fetch DAO proposals:', error);
        res.status(500).json({ error: 'Failed to fetch DAO proposals' });
    }
});

// Kept for any legacy components that might specifically call it.
router.get('/collab', requireAuth, async (req, res) => {
    try {
        const isAdmin = req.user.role === UserRole.ADMIN || req.user.role === UserRole.SYSTEM_ADMIN_LIVE;
        const where = isAdmin
            ? {}
            : { OR: [{ proposerId: req.user.id }, { artistId: req.user.id }] };

        const collabProposals = await prismaClient.collabProposal.findMany({
            where,
            include: {
                proposer: true, 
                artist: true,
                escrow: true,
                submittedWork: true, // FIX: Ensure submitted work is included for visibility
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

// Create a collab proposal.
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
        description, 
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
            if (!eventDate || !venue) {
                return res.status(400).json({ error: 'Missing eventDate or venue for urgent booking.' });
            }
            const urgentProposal = await prismaClient.collabProposal.create({
                data: {
                    eventName,
                    artistName: recipientName,
                    budget: String(budget),
                    currency,
                    paymentType: normalizedPaymentType,
                    milestones: normalizedPaymentType === 'Milestone Based' ? milestones : null,
                    contractContent,
                    description,
                    isUrgent: true,
                    eventDate: new Date(eventDate),
                    venue,
                    receiverNote,
                    status: ProposalStatus.PENDING,
                    proposer: { connect: { id: proposerId } },
                    artist: { connect: { id: recipientId } },
                },
                include: { proposer: true, artist: true },
            });
            return res.status(201).json(urgentProposal);
        }

        const draftProposal = await prismaClient.collabProposal.create({
            data: {
                eventName, artistName: recipientName, budget: String(budget), currency, paymentType: normalizedPaymentType, contractContent, isUrgent: false, receiverNote, 
                description, 
                status: ProposalStatus.DRAFT, 
                proposer: { connect: { id: proposerId } },
                artist: { connect: { id: recipientId } },
                milestones: normalizedPaymentType === 'Milestone Based' ? milestones : null,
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

// Update a DRAFT, PENDING, or NEGOTIATION proposal and enforce state transition.
router.put('/collab/:id', requireAuth, async (req, res) => {
    const { id } = req.params;
    const { budget, description } = req.body;
    const userId = req.user.id;

    const updates = {};
    if (budget) updates.budget = budget;
    if (description) updates.description = description;

    if (Object.keys(updates).length === 0) {
        return res.status(400).json({ message: "No valid fields to update provided." });
    }

    try {
        const proposal = await prismaClient.collabProposal.findFirstOrThrow({
            where: { id },
            include: { artist: true, proposer: true },
        });

        if (proposal.proposerId !== userId) {
            return res.status(403).json({ message: "Forbidden: Only the proposer can modify this proposal." });
        }
        
        if (![ProposalStatus.DRAFT, ProposalStatus.NEGOTIATION, ProposalStatus.PENDING].includes(proposal.status)) {
            return res.status(400).json({ message: `Cannot update a proposal with status ${proposal.status}` });
        }

        if (updates.budget) {
            const numericBudget = parseFloat(updates.budget);
            if (isNaN(numericBudget)) {
                return res.status(400).json({ error: 'Invalid budget amount.' });
            }
            updates.budget = String(numericBudget);
        }

        const updatedProposal = await prismaClient.collabProposal.update({
            where: { id },
            data: {
                ...updates,
                status: ProposalStatus.PENDING,
            },
            include: { proposer: true, artist: true, chatHistory: { include: { sender: true } }, escrow: true },
        });
        
        await notificationService.sendAdminNewProposalAlert(updatedProposal);
        await notificationService.sendProposalUpdateNotification(updatedProposal.artist, updatedProposal.proposer, updatedProposal);

        res.json(updatedProposal);
    } catch (error) {
        if (error.code === 'P2025') return res.status(404).json({ message: 'Proposal not found.' });
        console.error(`Failed to update proposal ${id}:`, error);
        res.status(500).json({ message: `Error updating proposal: ${error.message}` });
    }
});

// Add a message to a proposal's chat
router.post('/collab/:id/chat', requireAuth, async (req, res) => {
    const { id: proposalId } = req.params;
    const { message } = req.body;
    const senderId = req.user.id;

    if (!message || typeof message !== 'string' || message.trim() === '') {
        return res.status(400).json({ message: 'Message text cannot be empty.' });
    }

    try {
        const proposal = await prismaClient.collabProposal.findUnique({ where: { id: proposalId }, include: {proposer: true, artist: true} });
        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });

        if (senderId !== proposal.proposerId && senderId !== proposal.artistId) {
            return res.status(403).json({ message: 'You are not a party to this proposal.' });
        }

        const newMessage = await prismaClient.message.create({
            data: { text: message, senderId, proposalId },
            include: { sender: true },
        });

        const recipient = senderId === proposal.proposerId ? proposal.artist : proposal.proposer;
        await notificationService.sendNewChatMessage(recipient, req.user, proposal, message);

        res.status(201).json(newMessage);
    } catch (error) {
        console.error(`Failed to send message for proposal ${proposalId}:`, error);
        res.status(500).json({ message: 'Failed to send message.' });
    }
});

router.post('/collab/:id/submit', requireAuth, async (req, res) => {
    const { id } = req.params;
    try {
        const proposal = await prismaClient.collabProposal.findFirstOrThrow({ where: { id, proposerId: req.user.id } });

        if (proposal.status !== ProposalStatus.DRAFT && proposal.status !== ProposalStatus.NEGOTIATION) {
            return res.status(400).json({ message: `Only DRAFT or NEGOTIATION proposals can be submitted.` });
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
        
        await notificationService.sendNotification(proposal.proposerId, `Your proposal \"${proposal.eventName}\" was denied by an admin.`, 'error');
        res.status(200).json({ message: 'Proposal denied, simulated refund (if applicable) processed, and record deleted.' });

    } catch (error) {
        console.error(`Admin failed to deny proposal ${id}:`, error);
        if (error.code === 'P2025') { 
            return res.status(404).json({ message: 'Proposal or associated escrow not found during deletion.' });
        }
        res.status(500).json({ message: 'Failed to deny proposal.' });
    }
});

router.post('/collab/:id/respond', requireAuth, async (req, res) => {
    const { id } = req.params;
    const { response } = req.body; // 'ACCEPTED' or 'REJECTED'
    
    if (![ProposalStatus.ACCEPTED, ProposalStatus.REJECTED].includes(response)) {
        return res.status(400).json({ message: 'Invalid response. Must be \"ACCEPTED\" or \"REJECTED\".' });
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

router.post('/collab/:id/fulfill', requireAuth, async (req, res) => {
    const { id } = req.params;
    const { submittedWorkLink, workDescription } = req.body;

    if (!submittedWorkLink) {
        return res.status(400).json({ message: 'Submitted work link is required.' });
    }

    try {
        const proposal = await prismaClient.collabProposal.findFirstOrThrow({
            where: { id, artistId: req.user.id },
            include: { proposer: true, artist: true }
        });

        if (proposal.status !== ProposalStatus.FUNDED) {
            return res.status(400).json({ message: `Can only fulfill a FUNDED proposal.` });
        }

        const updatedProposal = await prismaClient.$transaction(async (tx) => {
            await tx.submittedWork.create({
                data: {
                    submittedWorkLink,
                    workDescription,
                    proposal: { connect: { id } },
                    proposer: { connect: { id: proposal.proposerId } },
                    artist: { connect: { id: proposal.artistId } },
                },
            });

            return tx.collabProposal.update({
                where: { id },
                data: { status: ProposalStatus.FULFILLED },
                include: { proposer: true, artist: true, submittedWork: true },
            });
        });

        await notificationService.sendWorkSubmitted(updatedProposal.proposer, updatedProposal.artist, updatedProposal);
        res.json(updatedProposal);

    } catch (error) {
        if (error.code === 'P2025') return res.status(404).json({ message: 'Proposal not found or you are not the artist for this proposal.' });
        console.error(`Artist failed to fulfill proposal ${id}:`, error);
        res.status(500).json({ message: 'Failed to fulfill proposal.' });
    }
});

router.post('/collab/:id/release', requireAuth, async (req, res) => {
    const { id } = req.params;
    try {
        const proposal = await prismaClient.collabProposal.findUnique({
            where: { id },
            include: { escrow: true, proposer: true, artist: true } 
        });

        if (!proposal) return res.status(404).json({ message: 'Proposal not found.' });
        if (proposal.proposerId !== req.user.id) return res.status(403).json({ message: 'Forbidden: Only the proposer can release funds.' });
        if (proposal.status !== ProposalStatus.FULFILLED) return res.status(400).json({ message: `Cannot release funds. Work must be FULFILLED first.`});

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

// Get a single proposal by ID. Checks for DAO then Collab.
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const proposal = await prismaClient.dAOProposal.findUnique({ 
      where: { id },
      include: { proposer: true },
    });
    if (proposal) {
      return res.json({...proposal, type: 'DAO'});
    }
    
    const collab = await prismaClient.collabProposal.findUnique({
      where: {id},
      include: {
        proposer: true, 
        artist: true, 
        escrow: true,
        submittedWork: true, // FIX: Ensure submitted work is included for visibility
        chatHistory: { 
          include: { sender: true },
          orderBy: { timestamp: 'asc' },
        },
      }
    });

    if(collab && (collab.proposerId === req.user.id || collab.artistId === req.user.id || req.user.role === UserRole.ADMIN || req.user.role === UserRole.SYSTEM_ADMIN_LIVE)) {
      return res.json({...collab, type: 'COLLAB'});
    }
    
    res.status(404).json({ error: 'Proposal not found or access denied' });

  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch proposal' });
  }
});

// Create a new DAO proposal
router.post('/dao', requireAuth, async (req, res) => {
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

// Update a DAO proposal
router.put('/dao/:id', requireAuth, async (req, res) => {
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

// Delete a DAO proposal
router.delete('/dao/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const proposal = await prismaClient.dAOProposal.findUnique({ where: { id } });
    if (!proposal) {
        return res.status(404).json({ error: 'Proposal not found' });
    }
    if (proposal.proposerId !== req.user.id && req.user.role !== UserRle.ADMIN) {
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
