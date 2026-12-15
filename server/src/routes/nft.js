const express = require('express');
const multer = require('multer');
const { ethers } = require('ethers');
const { getPrisma } = require('../db.js');
const { requireAuth } = require('../middleware.js'); // Import the requireAuth middleware

const router = express.Router();
const prismaClient = getPrisma();
const ipfsUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.post('/ipfs/upload', requireAuth, ipfsUpload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'File is required.' });
  const pinataJwt = process.env.PINATA_JWT?.trim();
  if (!pinataJwt) return res.status(503).json({ error: 'IPFS upload is not configured on the server.' });

  try {
    const formData = new FormData();
    formData.append('file', new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname);
    const pinataResponse = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
      method: 'POST',
      headers: { Authorization: `Bearer ${pinataJwt}` },
      body: formData,
    });
    const pinataData = await pinataResponse.json();
    if (!pinataResponse.ok) throw new Error(pinataData?.error?.message || 'Pinata upload failed.');
    const gatewayUrl = process.env.IPFS_GATEWAY_URL || 'https://gateway.pinata.cloud';
    res.status(201).json({ url: `${gatewayUrl}/ipfs/${pinataData.IpfsHash}`, cid: pinataData.IpfsHash });
  } catch (error) {
    console.error('IPFS upload failed:', error);
    res.status(500).json({ error: 'Failed to upload file to IPFS.' });
  }
});

// Get all NFTs
router.get('/', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const isAdmin = ['ADMIN', 'SYSTEM_ADMIN_LIVE'].includes(req.user.role);
    const nfts = await prismaClient.nFT.findMany({
      where: isAdmin ? {} : { ownerId: req.user.id },
      include: { owner: true },
    });
    res.json(nfts);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch NFTs' });
  }
});

// Get a single NFT by ID
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const nft = await prismaClient.nFT.findUnique({
      where: { id },
      include: { owner: true },
    });
    if (nft) {
      const isAdmin = ['ADMIN', 'SYSTEM_ADMIN_LIVE'].includes(req.user.role);
      if (!isAdmin && nft.ownerId !== req.user.id) {
        return res.status(403).json({ error: 'Forbidden: You do not have access to this NFT.' });
      }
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
  const { tokenId, contractAddress, metadataUrl, chainId } = req.body;

  if (!tokenId || !ethers.utils.isAddress(contractAddress) || !metadataUrl) {
    return res.status(400).json({ error: 'Valid tokenId, contractAddress, and metadataUrl are required.' });
  }

  const numericChainId = Number(chainId);
  const rpcUrl = {
    11155111: process.env.SEPOLIA_RPC_URL,
    80002: process.env.AMOY_RPC_URL,
    137: process.env.POLYGON_RPC_URL,
  }[numericChainId];

  if (!rpcUrl || !req.user.walletAddress) {
    return res.status(503).json({ error: 'Live NFT ownership verification is not configured for this chain or wallet.' });
  }

  try {
    const provider = new ethers.providers.JsonRpcProvider(rpcUrl);
    const nftContract = new ethers.Contract(contractAddress, ['function ownerOf(uint256) view returns (address)'], provider);
    const onChainOwner = await nftContract.ownerOf(tokenId);
    if (onChainOwner.toLowerCase() !== req.user.walletAddress.toLowerCase()) {
      return res.status(403).json({ error: 'The connected wallet does not own this NFT.' });
    }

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

// -- Fractionalization Endpoint (Placeholder) --
// This endpoint is reserved for the future implementation of NFT fractionalization.
// WARNING: The current fractionalization contract and logic are a prototype and
// have been disabled pending a full security audit and legal review, as per
// the "Comprehensive Portal Features Status" report. Do not enable without clearance.
router.post('/:id/fractionalize', requireAuth, async (req, res) => {
    const { id } = req.params;
    
    // 1. Verify NFT ownership
    const nftToFractionalize = await prismaClient.nFT.findUnique({ where: { id } });
    if (!nftToFractionalize) {
        return res.status(404).json({ error: 'NFT not found' });
    }
    if (nftToFractionalize.ownerId !== req.user.id) {
        return res.status(403).json({ error: 'Forbidden: You do not own this NFT.' });
    }

    // 2. Return 'Not Implemented' status
    // This prevents the execution of the unaudited prototype code.
    return res.status(501).json({
        message: 'Feature Not Implemented: NFT fractionalization is under development.',
        details: 'This feature is pending a mandatory security audit and legal review before activation. Please contact the system administrator for more information.'
    });
});

module.exports = router;
