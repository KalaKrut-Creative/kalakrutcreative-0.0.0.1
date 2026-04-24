const express = require('express');

const router = express.Router();

// Get all proposals (now correctly fetches CollabProposals and shapes them for the front end)
router.get('/', async (req, res) => {
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();

    // 1. Fetch all CollabProposals with their proposers
    const collabProposals = await prismaClient.collabProposal.findMany({
      include: { proposer: true },
    });

    // 2. Get all unique artist IDs from the proposals
    const artistIds = [...new Set(collabProposals.map(p => p.artistId).filter(id => id))];

    // 3. Fetch all the user profiles for those artists in a single query
    const artists = await prismaClient.user.findMany({
      where: {
        id: { in: artistIds },
      },
      select: { id: true, name: true, avatar: true }, // Select only necessary fields
    });

    // 4. Create a quick-access map for the artist profiles
    const artistMap = new Map(artists.map(a => [a.id, a]));

    // 5. Transform the data to match the front-end's expected structure
    const responseData = collabProposals.map(proposal => {
      const { proposer, artistId, eventName, sentDate, ...rest } = proposal;
      return {
        ...rest,
        title: eventName,       // Map eventName to title
        createdAt: sentDate,    // Map sentDate to createdAt
        from: proposer,          // Alias proposer to from
        to: artistMap.get(artistId) || null, // Attach the full 'to' user object
      };
    });

    res.json(responseData);

  } catch (error) {
    console.error("Failed to fetch and shape proposals:", error);
    res.status(500).json({ error: 'Failed to fetch proposals' });
  }
});


// Get all collab proposals
router.get('/collab', async (req, res) => {
    try {
        const { getPrisma } = require('../db.js');
        const prismaClient = getPrisma();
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
        const { getPrisma } = require('../db.js');
        const prismaClient = getPrisma();
        if (paymentType === 'Lump Sum Escrow') {
            const newProposalWithEscrow = await prismaClient.$transaction(async (tx) => {
                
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
                        status: 'Pending', // CORRECTED: Explicitly set status
                        proposer: { connect: { id: proposerId } },
                        escrow: { connect: { id: newEscrow.id } },
                    },
                    include: { proposer: true, escrow: true },
                });

                return newCollabProposal;
            });
            res.status(201).json(newProposalWithEscrow);

        } else {
            const newCollabProposal = await prismaClient.collabProposal.create({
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
                    status: 'Pending', // CORRECTED: Explicitly set status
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

// Get a single proposal by ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    const proposal = await prismaClient.dAOProposal.findUnique({ // UNTOUCHED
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
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    const newProposal = await prismaClient.dAOProposal.create({ // UNTOUCHED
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
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    const updatedProposal = await prismaClient.dAOProposal.update({ // UNTOUCHED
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
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    await prismaClient.dAOProposal.delete({ // UNTOUCHED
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
