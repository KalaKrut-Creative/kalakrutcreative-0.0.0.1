// This is the authoritative route for managing contracts. The duplicate at src/routes/contract.js has been removed.
const express = require('express');
const { getPrisma } = require('../db.js');
const { requireAuth, requireRole } = require('../middleware.js');
const { UserRole } = require('@prisma/client');

const router = express.Router();
const prismaClient = getPrisma();

// Get all contracts
router.get('/', requireAuth, async (req, res) => {
  try {
    const isAdmin = req.user.role === UserRole.ADMIN || req.user.role === UserRole.SYSTEM_ADMIN_LIVE;
    const where = isAdmin
      ? {} 
      : { 
          OR: [
            { initiatorId: req.user.id },
            { parties: { some: { id: req.user.id } } },
            { gig: { artistId: req.user.id } },
            { gig: { createdById: req.user.id } },
          ],
        };

    const contracts = await prismaClient.contract.findMany({
      where,
      include: { gig: true, initiator: true, parties: true, escrow: true },
    });
    res.json(contracts);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch contracts' });
  }
});

// Get a single contract by ID
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const contract = await prismaClient.contract.findUnique({
      where: { id },
      include: { gig: true, initiator: true, parties: true, escrow: true },
    });
    if (!contract) {
      return res.status(404).json({ error: 'Contract not found' });
    }

    // Security check: User must be initiator, part of the gig, or an Admin
    const isInitiator = contract.initiatorId === req.user.id;
    const isGigParty = contract.gig && (contract.gig.artistId === req.user.id || contract.gig.createdById === req.user.id);
    const isParty = contract.parties?.some((party) => party.id === req.user.id);
    const isAdmin = req.user.role === UserRole.ADMIN || req.user.role === UserRole.SYSTEM_ADMIN_LIVE;
    if (!isInitiator && !isParty && !isGigParty && !isAdmin) {
        return res.status(403).json({ error: 'Forbidden: You do not have access to this contract.' });
    }

    res.json(contract);

  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch contract' });
  }
});

// Create a new contract
router.post('/', requireAuth, async (req, res) => {
  const { title, terms, status, gigId } = req.body;
  const initiatorId = req.user.id; // Use authenticated user as initiator
  try {
    const newContract = await prismaClient.contract.create({
      data: {
        title,
        terms,
        status,
        gigId,
        initiatorId,
      },
      include: { gig: true, initiator: true },
    });
    res.status(201).json(newContract);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create contract' });
  }
});

// Update a contract
router.put('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { title, terms, status } = req.body;
  try {
    const contract = await prismaClient.contract.findUnique({ where: { id } });
    if (!contract) {
        return res.status(404).json({ error: 'Contract not found' });
    }
    if (contract.initiatorId !== req.user.id && req.user.role !== UserRole.ADMIN) {
        return res.status(403).json({ error: 'Forbidden: You do not have permission to update this contract.' });
    }

    const updatedContract = await prismaClient.contract.update({
      where: { id },
      data: {
        title,
        terms,
        status,
      },
      include: { gig: true, initiator: true },
    });
    res.json(updatedContract);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Contract not found' });
    }
    res.status(500).json({ error: 'Failed to update contract' });
  }
});

// Delete a contract
router.delete('/:id', requireAuth, requireRole(UserRole.ADMIN), async (req, res) => {
  const { id } = req.params;
  try {
    await prismaClient.contract.delete({
      where: { id },
    });
    res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Contract not found' });
    }
    res.status(500).json({ error: 'Failed to delete contract' });
  }
});

module.exports = router;
