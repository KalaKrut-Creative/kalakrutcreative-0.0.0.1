const express = require('express');
const { getPrisma } = require('../db.js');

const router = express.Router();
const prismaClient = getPrisma();

// Get all NFTs
router.get('/', async (req, res) => {
  try {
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
  const { ownerId: walletAddress, tokenId, contractAddress, metadataUrl } = req.body;

  if (!walletAddress) {
      return res.status(400).json({ error: 'ownerId (wallet address) is required.' });
  }

  try {
    // Find the user by their wallet address.
    const user = await prismaClient.user.findUnique({
      where: {
        walletAddress: walletAddress,
      },
    });

    if (!user) {
      return res.status(404).json({ error: `User with wallet address ${walletAddress} not found.` });
    }

    // Now, create the NFT with the found user's ID.
    const newNFT = await prismaClient.nFT.create({
      data: {
        ownerId: user.id, // Use the user's actual ID
        tokenId,
        contractAddress,
        metadataUrl,
      },
      include: { owner: true },
    });

    res.status(201).json(newNFT);
  } catch (error) {
    console.error("Failed to create NFT:", error);
    if (error.code === 'P2002') { // Unique constraint violation
        return res.status(409).json({ error: 'This NFT (token ID and contract address) has already been registered.' });
    }
    res.status(500).json({ error: 'Failed to create NFT' });
  }
});


// Update an NFT (e.g., transfer ownership)
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { ownerId, metadataUrl } = req.body; // Only allow updating owner and metadata
  try {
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
