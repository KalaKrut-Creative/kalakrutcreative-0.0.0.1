const express = require('express');
const { sendEmail } = require('../utils/email.js'); // Import the email utility

const router = express.Router();

// Get all proposals (now correctly fetches CollabProposals and shapes them for the front end)
router.get('/', async (req, res) => {
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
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

// Create a new collab proposal or urgent booking
router.post('/collab', async (req, res) => {
    const {
        eventName,
        artistId,
        artistName,
        budget,
        currency,
        paymentType,
        milestones, // This will now be an array of milestone objects
        contractContent,
        isUrgent,
        receiverNote,
        proposerId,
        eventDate,
        venue,
    } = req.body;

    if (!eventName || !artistId || !budget || !proposerId) {
        return res.status(400).json({ error: 'Missing required fields for proposal.', message: 'Missing required fields for proposal.' });
    }

    try {
        const { getPrisma } = require('../db.js');
        const prismaClient = getPrisma();
        
        const numericBudget = parseFloat(budget);
        if (isNaN(numericBudget)) {
            return res.status(400).json({ error: 'Invalid budget amount.' });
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
            budget, // Keep as string for the proposal itself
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

        if (normalizedPaymentType === 'Lump Sum') {
            const artist = await prismaClient.user.findUnique({ where: { id: artistId } });
            if (!artist) {
                const newCollabProposal = await prismaClient.collabProposal.create({
                    data: proposalData,
                    include: { proposer: true },
                });
                return res.status(201).json({
                    ...newCollabProposal,
                    warning: 'Escrow was not auto-created because artist profile is not linked in backend users yet.',
                });
            }

            const newProposalWithEscrow = await prismaClient.$transaction(async (tx) => {
                const newEscrow = await tx.escrowContract.create({
                    data: {
                        status: 'CREATED',
                        amount: numericBudget,
                        parties: {
                            connect: [{ id: proposerId }, { id: artistId }],
                        },
                    },
                });

                const newCollabProposal = await tx.collabProposal.create({
                    data: {
                        ...proposalData,
                        escrow: { connect: { id: newEscrow.id } },
                    },
                    include: { proposer: true, escrow: true },
                });

                return newCollabProposal;
            });
            res.status(201).json(newProposalWithEscrow);

        } else {
            const newCollabProposal = await prismaClient.collabProposal.create({
                data: proposalData,
                include: { proposer: true },
            });
            res.status(201).json(newCollabProposal);
        }
    } catch (error) {
        console.error('Failed to create collab proposal:', error);
        res.status(500).json({ error: 'Failed to create collab proposal. See server logs for details.', message: 'Failed to create collab proposal. See server logs for details.' });
    }
});


// NEW: Admin endpoint to update the status of a collab proposal
router.put('/collab/:id/status', async (req, res) => {
    const { id } = req.params;
    const { status } = req.body; // Expecting "Approved" or "Rejected"

    if (!status || !['Approved', 'Rejected'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status provided. Must be "Approved" or "Rejected".' });
    }

    try {
        const { getPrisma } = require('../db.js');
        const prismaClient = getPrisma();
        
        const updatedProposal = await prismaClient.collabProposal.update({
            where: { id },
            data: { status },
            include: { proposer: true, escrow: true },
        });
        
        // --- ADDING EMAIL NOTIFICATION ---
        if (updatedProposal.proposer && updatedProposal.proposer.email) {
            const subject = `Your Booking Proposal for "${updatedProposal.eventName}" has been ${status}`;
            const text = `Hello ${updatedProposal.proposer.name},\n\nYour booking proposal for the event "${updatedProposal.eventName}" with ${updatedProposal.artistName} has been ${status}.\n\nYou can view the details on your KalaKrut dashboard.`;
            const html = `<p>Hello ${updatedProposal.proposer.name},</p><p>Your booking proposal for the event "<strong>${updatedProposal.eventName}</strong>" with <strong>${updatedProposal.artistName}</strong> has been <strong>${status}</strong>.</p><p>You can view the details on your KalaKrut dashboard.</p>`;
            
            await sendEmail(updatedProposal.proposer.email, null, subject, text, html);
        }
        // --- END OF ADDITION ---
        
        res.json(updatedProposal);
    } catch (error) {
        console.error(`Failed to update proposal ${id}:`, error);
        if (error.code === 'P2025') { // Prisma code for record not found
            return res.status(404).json({ error: 'Proposal not found.' });
        }
        res.status(500).json({ error: 'Failed to update proposal status.' });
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

    // --- ADDING EMAIL NOTIFICATION ---
    if (updatedProposal.proposer && updatedProposal.proposer.email && status) {
        const subject = `Your DAO Proposal "${updatedProposal.title}" has been ${status}`;
        const text = `Hello ${updatedProposal.proposer.name},\n\nYour DAO proposal titled "${updatedProposal.title}" has been updated to a status of ${status}.\n\nLog in to the platform to see more details and next steps.`;
        const html = `<p>Hello ${updatedProposal.proposer.name},</p><p>Your DAO proposal titled "<strong>${updatedProposal.title}</strong>" has been updated to a status of <strong>${status}</strong>.</p><p>Log in to the platform to see more details and next steps.</p>`;
        
        await sendEmail(updatedProposal.proposer.email, null, subject, text, html);
    }
    // --- END OF ADDITION ---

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
