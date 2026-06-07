const express = require('express');
const crypto = require('crypto');
const { getPrisma } = require('../db.js');
const ethers = require('ethers');
const notificationService = require('../services/notificationService.js');

const parseUnits = ethers.parseUnits || (ethers.utils && ethers.utils.parseUnits);
const formatUnits = ethers.formatUnits || (ethers.utils && ethers.utils.formatUnits);

if (typeof parseUnits !== 'function') {
  throw new Error("Could not find a valid 'parseUnits' function in the 'ethers' library.");
}

const { Wallet, Contract } = ethers;
const JsonRpcProvider = ethers.JsonRpcProvider || ethers.providers.JsonRpcProvider;

const router = express.Router();
const prismaClient = getPrisma();

const AIRDROP_AMOUNT = parseUnits('100', 18);
const KALA_TOKEN_ADDRESS = process.env.KALA_TOKEN_CONTRACT_ADDRESS;
const ADMIN_PRIVATE_KEY = process.env.ADMIN_PRIVATE_KEY;
const provider = new JsonRpcProvider(process.env.RPC_URL);

const mapRoleToEnum = (roleString) => {
    const normalizedRole = String(roleString || '').trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').toUpperCase();
    const roleMap = {
      ARTIST: 'ARTIST',
      VENUE: 'VENUE',
      'SERVICE PROVIDER': 'SERVICE_PROVIDER',
      ORGANIZER: 'ORGANIZER',
      SPONSOR: 'SPONSOR',
      REVELLER: 'REVELLER',
      ADMIN: 'ADMIN',
      'DAO MEMBER': 'DAO_MEMBER',
      'DAO GOVERNOR': 'DAO_GOVERNOR',
      'SYSTEM ADMIN (LIVE)': 'SYSTEM_ADMIN_LIVE',
      'SYSTEM ADMIN LIVE': 'SYSTEM_ADMIN_LIVE',
    };
    return roleMap[normalizedRole];
  };

router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const request = await prismaClient.joinRequest.findUnique({ where: { id } });
    if (request) res.json(request);
    else res.status(404).json({ error: 'Join request not found' });
  } catch (error) {
    console.error('Failed to fetch join request:', error);
    res.status(500).json({ error: 'Failed to fetch join request', details: error.message });
  }
});

router.get('/status/:walletAddress', async (req, res) => {
  const { walletAddress } = req.params;
  try {
    const request = await prismaClient.joinRequest.findFirst({
      where: { walletAddress: { equals: walletAddress, mode: 'insensitive' } },
      orderBy: { createdAt: 'desc' },
    });
    if (request) res.json({ status: request.status });
    else res.json({ status: 'NOT_FOUND' });
  } catch (error) {
    console.error('Failed to fetch join request status:', error);
    res.status(500).json({ error: 'Failed to fetch status', details: error.message });
  }
});

router.post('/', async (req, res) => {
    try {
      const { email, name, walletAddress, role } = req.body;
      const roleEnum = mapRoleToEnum(role);
      const normalizedWalletAddress = walletAddress?.toLowerCase();

      if (!email || !name || !role || !roleEnum) {
        return res.status(400).json({ error: 'Missing or invalid required fields: email, name, role.', receivedRole: role });
      }

      const existingUser = await prismaClient.user.findUnique({ where: { email } });
      if (existingUser) {
        return res.status(409).json({ error: 'A user with this email already exists.' });
      }

      const existingRequest = await prismaClient.joinRequest.findUnique({ where: { email } });

      const requestData = {
        name,
        walletAddress: normalizedWalletAddress,
        role: roleEnum,
        formData: req.body,
        status: 'PENDING',
      };

      if (existingRequest) {
        if (['PENDING', 'APPROVED'].includes(existingRequest.status)) {
          return res.status(409).json({ error: `A join request with this email already exists with status: ${existingRequest.status}.` });
        }

        if (existingRequest.status === 'DENIED') {
          const updatedRequest = await prismaClient.joinRequest.update({
            where: { email },
            data: { ...requestData, updatedAt: new Date() },
          });
          return res.status(200).json(updatedRequest);
        }

      } else {
        const newRequest = await prismaClient.joinRequest.create({
          data: { email, ...requestData },
        });
        return res.status(201).json(newRequest);
      }
    } catch (error) {
      if (error.code === 'P2002') {
        return res.status(409).json({ error: 'A join request with this email or wallet address already exists.' });
      }
      console.error('Failed to process join request:', error);
      res.status(500).json({ error: 'Failed to process join request', details: error.message });
    }
  });

router.get('/admin/all', async (req, res) => {
    try {
        const requests = await prismaClient.joinRequest.findMany({ orderBy: { createdAt: 'desc' } });
        res.json(requests || []);
    } catch (error) {
        console.error('Failed to retrieve join requests:', error);
        res.status(500).json({ error: 'Failed to retrieve join requests', details: error.message });
    }
});

router.post('/admin/approve/:id', async (req, res) => {
    const { id } = req.params;
    console.log(`[Approval Start] For join request ID: ${id}`);

    const joinRequest = await prismaClient.joinRequest.findUnique({ where: { id } });

    if (!joinRequest) {
        return res.status(404).json({ error: 'Join request not found' });
    }
    if (joinRequest.status !== 'PENDING') {
        return res.status(400).json({ error: `Request has status '${joinRequest.status}' and cannot be re-approved.` });
    }

    const existingUser = await prismaClient.user.findUnique({ where: { email: joinRequest.email } });
    if (existingUser) {
        console.warn(`[Approval Warning] Found orphaned user for ${joinRequest.email}. Deleting to restart process.`);
        await prismaClient.user.delete({ where: { email: joinRequest.email } });
    }

    let newUser;
    const token = crypto.randomBytes(32).toString('hex');

    try {
        newUser = await prismaClient.$transaction(async (tx) => {
            console.log(`[Transaction Start] Processing approval for ${joinRequest.email}`);
            const formData = typeof joinRequest.formData === 'object' && joinRequest.formData !== null ? joinRequest.formData : {};
            
            let profileData = {};
            switch (joinRequest.role) {
                case 'ARTIST': profileData = { artistProfile: { create: { artistName: joinRequest.name, bio: formData.bio||'', musicBrainzId: formData.musicBrainzId||null } } }; break;
                case 'VENUE': profileData = { venueProfile: { create: { venueName: formData.venueName || joinRequest.name, capacity: formData.capacity ? parseInt(formData.capacity,10):null, amenities: formData.amenities||[] } } }; break;
                case 'SPONSOR': profileData = { sponsorProfile: { create: { sponsorName: formData.sponsorName || joinRequest.name, sponsorshipTier: formData.sponsorshipTier || 'BRONZE' } } }; break;
                case 'ORGANIZER': profileData = { organizerProfile: { create: { organizerName: formData.organizerName || joinRequest.name } } }; break;
                case 'SERVICE_PROVIDER': profileData = { serviceProviderProfile: { create: { serviceProviderName: formData.serviceProviderName || joinRequest.name, serviceType: formData.serviceType || 'OTHER' } } }; break;
                case 'REVELLER': profileData = { revellerProfile: { create: { interests: formData.interests || [] } } }; break;
                default: console.warn(`Approving user with unhandled role: '${joinRequest.role}'.`); break;
            }

            const createdUser = await tx.user.create({
                data: {
                    email: joinRequest.email,
                    name: joinRequest.name,
                    walletAddress: joinRequest.walletAddress,
                    role: joinRequest.role || 'REVELLER',
                    status: 'PENDING_PASSWORD_SETUP',
                    location: formData.location || '',
                    ...profileData,
                },
                include: { artistProfile: true, venueProfile: true, sponsorProfile: true, organizerProfile: true, serviceProviderProfile: true, revellerProfile: true },
            });
            console.log(`[Transaction] Created user ID: ${createdUser.id}`);

            if (joinRequest.walletAddress) {
                await tx.account.upsert({
                    where: { provider_providerAccountId: { provider: 'ethereum', providerAccountId: joinRequest.walletAddress.toLowerCase() } },
                    update: { userId: createdUser.id },
                    create: { userId: createdUser.id, type: 'wallet', provider: 'ethereum', providerAccountId: joinRequest.walletAddress.toLowerCase() },
                });
                console.log(`[Transaction] Upserted account for wallet: ${joinRequest.walletAddress}`);
            }

            const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
            const expiration = new Date();
            expiration.setHours(expiration.getHours() + 24);
            await tx.passwordResetToken.create({
                data: { identifier: createdUser.email, token: hashedToken, expires: expiration },
            });
            console.log(`[Transaction] Created password reset token for ${createdUser.email}`);

            await tx.joinRequest.update({ where: { id }, data: { status: 'APPROVED' } });
            console.log(`[Transaction] Marked join request ${id} as APPROVED.`);

            return createdUser;
        });
        console.log("[Transaction Success] All database operations completed successfully.");

    } catch (error) {
        console.error(`[Transaction FAILED] Could not approve join request ${id}. Rolled back all changes.`, error);
        return res.status(500).json({ 
            error: 'Failed to approve join request due to a database error. The operation was safely rolled back.',
            details: error.message 
        });
    }

    // --- Side Effects (Post-Transaction) ---

    // 1. Airdrop KALA tokens
    let airdropTx = null;
    if (joinRequest.walletAddress) {
        try {
            const adminWallet = new Wallet(ADMIN_PRIVATE_KEY, provider);
            const kalaToken = new Contract(KALA_TOKEN_ADDRESS, ['function transfer(address, uint256)'], adminWallet);
            const tx = await kalaToken.transfer(joinRequest.walletAddress, AIRDROP_AMOUNT);
            airdropTx = tx.hash;
            console.log(`[Airdrop Success] Tx: ${airdropTx}`);
            await prismaClient.transaction.create({
                data: { userId: newUser.id, type: 'AIRDROP', amount: AIRDROP_AMOUNT.toString(), status: 'COMPLETED', txHash: airdropTx, description: 'Initial KALA token airdrop.' },
            });
        } catch (airdropError) {
            console.error(`[Airdrop FAILED] For ${joinRequest.walletAddress}:`, airdropError);
        }
    }

    // 2. Send Welcome Email
    const setPasswordLink = `${process.env.FRONTEND_URL}/auth/set-password?token=${token}&email=${encodeURIComponent(newUser.email)}`;
    console.log(`[Email] Attempting to send welcome email to ${newUser.email}...`);
    const emailResult = await notificationService.sendWelcomeEmail(newUser, setPasswordLink);

    if (emailResult.success) {
        console.log(`[Approval Success] Welcome email sent. Log ID: ${emailResult.logId}`);
        return res.status(201).json({ message: 'User created and welcome email sent.', user: newUser, airdropTx });
    } else {
        console.error(`[Approval Warning] User created, but email failed. Log ID: ${emailResult.logId}`);
        return res.status(207).json({
            message: 'User created successfully, but the welcome email could not be sent. Please use the admin resend feature.',
            user: newUser,
            airdropTx,
            emailError: emailResult.error || 'Unknown error',
        });
    }
});

router.post('/admin/deny/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const joinRequest = await prismaClient.joinRequest.findUnique({ where: { id } });
        if (!joinRequest) return res.status(404).json({ error: 'Join request not found' });
        if (joinRequest.status !== 'PENDING') return res.status(400).json({ error: `Cannot deny a request with status '${joinRequest.status}'.` });

        const updatedRequest = await prismaClient.joinRequest.update({ where: { id }, data: { status: 'DENIED' } });
        const emailResult = await notificationService.sendDenialEmail(updatedRequest);

        if (emailResult.success) {
            res.json({ message: 'Join request denied and user has been notified.' });
        } else {
             console.error(`Failed to send denial email for join request ${updatedRequest.id}: ${emailResult.error}`);
             res.status(207).json({ message: 'Join request denied, but could not send notification email.', emailError: emailResult.error });
        }
    } catch (error) {
        if (error.code === 'P2025') return res.status(404).json({ error: 'Join request not found' });
        console.error('Failed to deny join request:', error);
        res.status(500).json({ error: 'Failed to deny join request.', details: error.message });
    }
});

router.delete('/admin/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prismaClient.joinRequest.delete({ where: { id } });
        res.status(204).send();
    } catch (error) {
        if (error.code === 'P2025') return res.status(404).json({ error: 'Join request not found' });
        console.error('Failed to delete join request:', error);
        res.status(500).json({ error: 'Failed to delete join request', details: error.message });
    }
});

module.exports = router;
