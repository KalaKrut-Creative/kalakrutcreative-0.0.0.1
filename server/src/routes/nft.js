const express = require('express');

const router = express.Router();

// Get all NFTs
router.get('/', async (req, res) => {
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    const nfts = await prismaClient.nFT.findMany({
      include: { owner: true },
    });
    res.json(nfts);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch NFTs' });
  }
});

// Get a single NFT by ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    const nft = await prismaClient.nFT.findUnique({
      where: { id },
      include: { owner: true },
    });
    if (nft) {
      res.json(nft);
    } else {
      res.status(404).json({ error: 'NFT not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch NFT' });
  }
});

// Create a new NFT
router.post('/', async (req, res) => {
  const { ownerId, tokenId, contractAddress, metadataUrl } = req.body;
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    const newNFT = await prismaClient.nFT.create({
      data: {
        ownerId,
        tokenId,
        contractAddress,
        metadataUrl,
      },
      include: { owner: true },
    });
    res.status(201).json(newNFT);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create NFT' });
  }
});

// Update an NFT (e.g., transfer ownership)
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { ownerId, metadataUrl } = req.body; // Only allow updating owner and metadata
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    const updatedNFT = await prismaClient.nFT.update({
      where: { id },
      data: {
        ownerId,
        metadataUrl,
      },
      include: { owner: true },
    });
    res.json(updatedNFT);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'NFT not found' });
    }
    res.status(500).json({ error: 'Failed to update NFT' });
  }
});

// Delete an NFT
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
    await prismaClient.nFT.delete({
      where: { id },
    });
    res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'NFT not found' });
    }
    res.status(500).json({ error: 'Failed to delete NFT' });
  }
});

module.exports = router;
