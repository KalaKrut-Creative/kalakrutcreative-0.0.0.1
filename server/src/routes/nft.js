const express = require('express');
const { getPrisma } = require('../db.js');
const { requireAuth } = require('../middleware.js'); // Import the requireAuth middleware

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

// Create a new NFT - PROTECTED
router.post('/', requireAuth, async (req, res) => {
  // The ownerId is now derived from the authenticated user, not the request body.
  const { tokenId, contractAddress, metadataUrl } = req.body;

  try {
    const newNFT = await prismaClient.nFT.create({
      data: {
        ownerId: req.user.id, // Securely assign to the logged-in user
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


// Update an NFT (e.g., transfer ownership) - PROTECTED
router.put('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  // Note: For transferring ownership, you'd have a separate, more secure process.
  // This allows updating metadata for an NFT owned by the user.
  const { metadataUrl } = req.body;
  try {
    const nftToUpdate = await prismaClient.nFT.findUnique({ where: { id } });
    if (!nftToUpdate) {
        return res.status(404).json({ error: 'NFT not found' });
    }
    // Authorization check: ensure the user owns the NFT they are trying to update.
    if (nftToUpdate.ownerId !== req.user.id) {
        return res.status(403).json({ error: 'Forbidden: You do not own this NFT.' });
    }

    const updatedNFT = await prismaClient.nFT.update({
      where: { id },
      data: {
        metadataUrl,
      },
      include: { owner: true },
    });
    res.json(updatedNFT);
  } catch (error) {
    if (error.code === 'P2025') {
      // This is now handled by the explicit check above, but kept as a fallback.
      return res.status(404).json({ error: 'NFT not found' });
    }
    res.status(500).json({ error: 'Failed to update NFT' });
  }
});

// Delete an NFT - PROTECTED
router.delete('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const nftToDelete = await prismaClient.nFT.findUnique({ where: { id } });
    if (!nftToDelete) {
        return res.status(404).json({ error: 'NFT not found' });
    }
    // Authorization check: ensure the user owns the NFT they are trying to delete.
    if (nftToDelete.ownerId !== req.user.id) {
        return res.status(403).json({ error: 'Forbidden: You do not own this NFT.' });
    }

    await prismaClient.nFT.delete({
      where: { id },
    });
    res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') {
        // This is now handled by the explicit check above, but kept as a fallback.
      return res.status(404).json({ error: 'NFT not found' });
    }
    res.status(500).json({ error: 'Failed to delete NFT' });
  }
});

module.exports = router;
