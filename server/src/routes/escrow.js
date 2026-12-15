const express = require('express');
const { getPrisma } = require('../db.js');
const { requireAuth } = require('../middleware.js'); // Import the requireAuth middleware

const router = express.Router();
const prismaClient = getPrisma();

// Get all escrow contracts
router.get('/', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const isAdmin = ['ADMIN', 'SYSTEM_ADMIN_LIVE'].includes(req.user.role);
    const escrowContracts = await prismaClient.escrowContract.findMany({
      where: isAdmin ? {} : { parties: { some: { id: req.user.id } } },
      include: { contract: true },
    });
    res.json(escrowContracts);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch escrow contracts' });
  }
});

// Get a single escrow contract by ID
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const escrowContract = await prismaClient.escrowContract.findUnique({
      where: { id },
      include: { contract: true, parties: true },
    });
    if (escrowContract) {
      const isAdmin = ['ADMIN', 'SYSTEM_ADMIN_LIVE'].includes(req.user.role);
      const isParty = escrowContract.parties?.some((party) => party.id === req.user.id);
      if (!isAdmin && !isParty) {
        return res.status(403).json({ error: 'Forbidden: You do not have access to this escrow.' });
      }
      res.json(escrowContract);
    } else {
      res.status(404).json({ error: 'Escrow contract not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch escrow contract' });
  }
});

// Create a new escrow contract - PROTECTED
router.post('/', requireAuth, async (req, res) => {
  const { contractId, escrowAddress, status, amount } = req.body;
  try {
    const newEscrowContract = await prismaClient.escrowContract.create({
      data: {
        contractId,
        escrowAddress,
        status,
        amount,
        parties: { connect: { id: req.user.id } },
      },
      include: { contract: true },
    });
    res.status(201).json(newEscrowContract);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create escrow contract' });
  }
});

// Update an escrow contract - PROTECTED
router.put('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { status, amount } = req.body;
  try {
    const escrowContract = await prismaClient.escrowContract.findUnique({
      where: { id },
      include: { parties: true },
    });
    if (!escrowContract) {
      return res.status(404).json({ error: 'Escrow contract not found' });
    }
    const isParty = escrowContract.parties.some((party) => party.id === req.user.id);
    const isAdmin = ['ADMIN', 'SYSTEM_ADMIN_LIVE'].includes(req.user.role);
    if (!isParty && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden: You are not authorized to update this escrow contract.' });
    }
    const updatedEscrowContract = await prismaClient.escrowContract.update({
      where: { id },
      data: {
        status,
        amount,
      },
      include: { contract: true },
    });
    res.json(updatedEscrowContract);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Escrow contract not found' });
    }
    res.status(500).json({ error: 'Failed to update escrow contract' });
  }
});

// Delete an escrow contract - PROTECTED
router.delete('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const escrowContract = await prismaClient.escrowContract.findUnique({
      where: { id },
      include: { parties: true },
    });
    if (!escrowContract) {
      return res.status(404).json({ error: 'Escrow contract not found' });
    }
    const isParty = escrowContract.parties.some((party) => party.id === req.user.id);
    const isAdmin = ['ADMIN', 'SYSTEM_ADMIN_LIVE'].includes(req.user.role);
    if (!isParty && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden: You are not authorized to delete this escrow contract.' });
    }
    await prismaClient.escrowContract.delete({
      where: { id },
    });
    res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Escrow contract not found' });
    }
    res.status(500).json({ error: 'Failed to delete escrow contract' });
  }
});

module.exports = router;
