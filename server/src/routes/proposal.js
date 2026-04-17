import express from 'express';
import pkg from '../generated/client/index.js'; const { PrismaClient } = pkg;

const prisma = new PrismaClient();
const router = express.Router();

// Get all proposals
router.get('/', async (req, res) => {
  try {
    const proposals = await prisma.dAOProposal.findMany({ // UPDATED
      include: { proposer: true },
    });
    res.json(proposals);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch proposals' });
  }
});

// Get a single proposal by ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const proposal = await prisma.dAOProposal.findUnique({ // UPDATED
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
router.post('/', async (req, res) => {
  const { title, description, status, proposerId } = req.body;
  try {
    const newProposal = await prisma.dAOProposal.create({ // UPDATED
      data: {
        title,
        description,
        status,
        proposerId,
      },
      include: { proposer: true },
    });
    res.status(201).json(newProposal);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create proposal' });
  }
});

// Update a proposal
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { title, description, status } = req.body;
  try {
    const updatedProposal = await prisma.dAOProposal.update({ // UPDATED
      where: { id },
      data: {
        title,
        description,
        status,
      },
      include: { proposer: true },
    });
    res.json(updatedProposal);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Proposal not found' });
    }
    res.status(500).json({ error: 'Failed to update proposal' });
  }
});

// Delete a proposal
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.dAOProposal.delete({ // UPDATED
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

// Get all collab proposals
router.get('/collab', async (req, res) => {
    try {
        const collabProposals = await prisma.collabProposal.findMany({
            include: { proposer: true, escrow: true },
        });
        res.json(collabProposals);
    } catch (error) {
        console.error('Failed to fetch collab proposals:', error);
        res.status(500).json({ error: 'Failed to fetch collab proposals' });
    }
});

// Create a new collab proposal
router.post('/collab', async (req, res) => {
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
        proposerId,
    } = req.body;

    if (!eventName || !artistId || !budget || !proposerId) {
        return res.status(400).json({ error: 'Missing required fields for proposal.' });
    }

    try {
        if (paymentType === 'Lump Sum Escrow') {
            const newProposalWithEscrow = await prisma.$transaction(async (tx) => {
                
                const newEscrow = await tx.escrowContract.create({
                    data: {
                        status: 'CREATED',
                        amount: parseFloat(budget),
                        parties: {
                            connect: [{ id: proposerId }, { id: artistId }],
                        },
                    },
                });

                const newCollabProposal = await tx.collabProposal.create({
                    data: {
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
                        proposer: { connect: { id: proposerId } },
                        escrow: { connect: { id: newEscrow.id } },
                    },
                    include: { proposer: true, escrow: true },
                });

                return newCollabProposal;
            });
            res.status(201).json(newProposalWithEscrow);

        } else {
            const newCollabProposal = await prisma.collabProposal.create({
                data: {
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
                    proposerId,
                },
                include: { proposer: true },
            });
            res.status(201).json(newCollabProposal);
        }
    } catch (error) {
        console.error('Failed to create collab proposal:', error);
        res.status(500).json({ error: 'Failed to create collab proposal. See server logs for details.' });
    }
});

export default router;
