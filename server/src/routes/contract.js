// This is the authoritative route for managing contracts. The duplicate at src/routes/contract.js has been removed.
const express = require('express');

const router = express.Router();

// Get all contracts
router.get('/', async (req, res) => {
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    const contracts = await prismaClient.contract.findMany({
      include: { gig: true, initiator: true },
    });
    res.json(contracts);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch contracts' });
  }
});

// Get a single contract by ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    const contract = await prismaClient.contract.findUnique({
      where: { id },
      include: { gig: true, initiator: true },
    });
    if (contract) {
      res.json(contract);
    } else {
      res.status(404).json({ error: 'Contract not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch contract' });
  }
});

// Create a new contract
router.post('/', async (req, res) => {
  const { title, terms, status, gigId, initiatorId } = req.body;
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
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
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { title, terms, status } = req.body;
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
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
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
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
