const express = require('express');
const { getPrisma } = require('../db.js');
const { requireAuth } = require('../middleware.js'); // Import the requireAuth middleware

const router = express.Router();
const prismaClient = getPrisma();

// Get all escrow contracts
router.get('/', async (req, res) => {
  try {
    const escrowContracts = await prismaClient.escrowContract.findMany({
      include: { contract: true },
    });
    res.json(escrowContracts);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch escrow contracts' });
  }
});

// Get a single escrow contract by ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const escrowContract = await prismaClient.escrowContract.findUnique({
      where: { id },
      include: { contract: true },
    });
    if (escrowContract) {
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
        creatorId: req.user.id, // Associate with the logged-in user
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
    // Note: Add logic here to verify if req.user.id is authorized to update this contract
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
    // Note: Add logic here to verify if req.user.id is authorized to delete this contract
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
