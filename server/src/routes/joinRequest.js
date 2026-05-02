const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { sendEmail } = require('../utils/email.js');
const { getPrisma } = require('../db.js');
const ethers = require('ethers');

const router = express.Router();
const prismaClient = getPrisma();

// Airdrop configuration
const AIRDROP_AMOUNT = ethers.parseUnits('100', 18); // 100 KALA tokens
const KALA_TOKEN_ADDRESS = process.env.KALA_TOKEN_CONTRACT_ADDRESS;
const ADMIN_PRIVATE_KEY = process.env.ADMIN_PRIVATE_KEY;
const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);

// Maps a frontend role label or enum-like role string to Prisma UserRole.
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

const getRoleSpecificTips = (role) => {
    const roleName = String(role).toUpperCase();
    switch (roleName) {
        case 'ARTIST':
             return "<li><strong>Artist Tip:</strong> Make sure your profile is complete and verified to appear in search results and start collaborating.</li>";
        case 'VENUE':
            return "<li><strong>Venue Tip:</strong> Use the 'Services Hub' to find certified Lead Generation tools to fill your calendar.</li>";
        case 'SERVICE_PROVIDER':
            return "<li><strong>Service Provider Tip:</strong> Be sure to list your services and set your rates in the 'Services Hub' to get discovered by artists and venues.</li>";
        case 'ORGANIZER':
            return "<li><strong>Organizer Tip:</strong> Start planning your next event using our 'Event Management' tools to coordinate with artists and venues seamlessly.</li>";
        case 'SPONSOR':
            return "<li><strong>Sponsor Tip:</strong> Check the 'DAO Governance' tab to vote on which artists receive community grants.</li>";
        case 'REVELLER':
            return "<li><strong>Reveller Tip:</strong> Subscribe to the 'Community Pro' plan to get early access to tickets and exclusive content.</li>";
        default:
            return "<li><strong>Getting Started:</strong> Explore the platform to discover new music, events, and collaboration opportunities.</li>";
    }
}

// --- PUBLIC ROUTES ---

// Get a single join request by ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const request = await prismaClient.joinRequest.findUnique({
      where: { id },
    });
    if (request) {
      res.json(request);
    } else {
      res.status(404).json({ error: 'Join request not found' });
    }
  } catch (error) {
    console.error('Failed to fetch join request:', error);
    res.status(500).json({ error: 'Failed to fetch join request', details: error.message });
  }
});

// Check the status of a join request by wallet address
router.get('/status/:walletAddress', async (req, res) => {
  const { walletAddress } = req.params;
  try {
    const request = await prismaClient.joinRequest.findFirst({
      where: {
        walletAddress: {
          equals: walletAddress,
          mode: 'insensitive',
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    if (request) {
      res.json({ status: request.status });
    } else {
      res.json({ status: 'NOT_FOUND' });
    }
  } catch (error) {
    console.error('Failed to fetch join request status:', error);
    res.status(500).json({ error: 'Failed to fetch status', details: error.message });
  }
});


// Create a new join request or update a denied one
router.post('/', async (req, res) => {
    try {
      const { email, name, walletAddress, role } = req.body;
      const roleEnum = mapRoleToEnum(role);
      const normalizedWalletAddress = walletAddress?.toLowerCase();

      // Basic validation
      if (!email || !name || !role || !roleEnum) {
        return res.status(400).json({ error: 'Missing or invalid required fields: email, name, role.', receivedRole: role });
      }
  
      // Check for an existing user account
      const existingUser = await prismaClient.user.findUnique({ where: { email } });
      if (existingUser) {
        return res.status(409).json({ error: 'A user with this email already exists.' });
      }
  
      const existingRequest = await prismaClient.joinRequest.findUnique({ where: { email } });
  
      const requestData = {
        name,
        walletAddress: normalizedWalletAddress,
        role: roleEnum, // Use the mapped enum value
        formData: req.body, // Capture the entire form payload
        status: 'PENDING',
      };
  
      if (existingRequest) {
        if (existingRequest.status === 'PENDING' || existingRequest.status === 'APPROVED') {
          return res.status(409).json({ error: `A join request with this email already exists with status: ${existingRequest.status}.` });
        }
  
        if (existingRequest.status === 'DENIED') {
          const updatedRequest = await prismaClient.joinRequest.update({
            where: { email },
            data: {
              ...requestData,
              updatedAt: new Date(),
            },
          });
          return res.status(200).json(updatedRequest);
        }

      } else {
        const newRequest = await prismaClient.joinRequest.create({
          data: {
            email,
            ...requestData,
          },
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

// --- ADMIN ROUTES ---

// Get all join requests
router.get('/admin/all', async (req, res) => {
    try {
        const requests = await prismaClient.joinRequest.findMany({
            orderBy: {
                createdAt: 'desc',
            },
        });
        res.json(requests || []);
    } catch (error) {
        console.error('Failed to retrieve join requests:', error);
        res.status(500).json({ error: 'Failed to retrieve join requests', details: error.message });
    }
});

// Approve a join request
router.post('/admin/approve/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const joinRequest = await prismaClient.joinRequest.findUnique({
            where: { id },
        });

        if (!joinRequest || joinRequest.status !== 'PENDING') {
            return res.status(404).json({ error: 'Join request not found or has already been processed.' });
        }
        
        const existingUser = await prismaClient.user.findUnique({
            where: { email: joinRequest.email },
        });

        if (existingUser) {
            return res.status(409).json({ error: 'A user with this email already exists. Cannot approve join request.' });
        }

        const formData = typeof joinRequest.formData === 'object' && joinRequest.formData !== null ? joinRequest.formData : {};

        let profileData = {};

        switch (joinRequest.role) {
            case 'ARTIST':
                profileData = {
                    artistProfile: {
                        create: {
                            artistName: joinRequest.name,
                            bio: formData.bio || '',
                            musicBrainzId: formData.musicBrainzId || null,
                        },
                    },
                };
                break;
            case 'VENUE':
                profileData = {
                    venueProfile: {
                        create: {
                            venueName: formData.venueName || joinRequest.name,
                            capacity: formData.capacity ? parseInt(formData.capacity, 10) : null,
                            amenities: formData.amenities || [],
                        },
                    },
                };
                break;
            case 'SPONSOR':
                profileData = {
                    sponsorProfile: {
                        create: {
                            sponsorName: formData.sponsorName || joinRequest.name,
                            sponsorshipTier: formData.sponsorshipTier || 'BRONZE',
                        },
                    },
                };
                break;
            case 'ORGANIZER':
                profileData = {
                    organizerProfile: {
                        create: {
                            organizerName: formData.organizerName || joinRequest.name,
                        },
                    },
                };
                break;
            case 'SERVICE_PROVIDER':
                profileData = {
                    serviceProviderProfile: {
                        create: {
                            serviceProviderName: formData.serviceProviderName || joinRequest.name,
                            serviceType: formData.serviceType || 'OTHER',
                        },
                    },
                };
                break;
            case 'REVELLER':
                profileData = {
                    revellerProfile: {
                        create: {
                            interests: formData.interests || [],
                        },
                    },
                };
                break;
        }

        const newUser = await prismaClient.user.create({
            data: {
                email: joinRequest.email,
                name: joinRequest.name,
                walletAddress: joinRequest.walletAddress,
                role: joinRequest.role || 'REVELLER',
                status: 'PENDING_PASSWORD_SETUP',
                location: formData.location || '',
                ...profileData,
            },
            include: {
                artistProfile: true,
                venueProfile: true,
                sponsorProfile: true,
                organizerProfile: true,
                serviceProviderProfile: true,
                revellerProfile: true,
            },
        });

        let airdropTx = null;
        if (joinRequest.walletAddress) {
            try {
                const adminWallet = new ethers.Wallet(ADMIN_PRIVATE_KEY, provider);
                const kalaToken = new ethers.Contract(KALA_TOKEN_ADDRESS, ['function transfer(address, uint256)'], adminWallet);
                const tx = await kalaToken.transfer(joinRequest.walletAddress, AIRDROP_AMOUNT);
                airdropTx = tx.hash;
                console.log(`Airdropped ${ethers.formatUnits(AIRDROP_AMOUNT, 18)} KALA to ${joinRequest.walletAddress} in tx: ${airdropTx}`);

                await prismaClient.transaction.create({
                    data: {
                        userId: newUser.id,
                        type: 'AIRDROP',
                        amount: AIRDROP_AMOUNT.toString(),
                        status: 'COMPLETED',
                        txHash: airdropTx,
                        description: 'Initial KALA token airdrop on approval.',
                    },
                });

            } catch (airdropError) {
                console.error(`Airdrop failed for ${joinRequest.walletAddress}:`, airdropError);
            }

            await prismaClient.account.upsert({
                where: {
                    provider_providerAccountId: {
                        provider: 'ethereum',
                        providerAccountId: joinRequest.walletAddress.toLowerCase(),
                    },
                },
                update: { userId: newUser.id, type: 'wallet' },
                create: {
                    userId: newUser.id,
                    type: 'wallet',
                    provider: 'ethereum',
                    providerAccountId: joinRequest.walletAddress.toLowerCase(),
                },
            });
        }

        const token = crypto.randomBytes(32).toString('hex');
        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
        const expiration = new Date();
        expiration.setHours(expiration.getHours() + 24);

        await prismaClient.passwordResetToken.create({
            data: {
                identifier: newUser.email,
                token: hashedToken,
                expires: expiration,
            },
        });

        await prismaClient.joinRequest.update({
            where: { id },
            data: { status: 'APPROVED' },
        });

        const setPasswordLink = `${process.env.FRONTEND_URL}/auth/set-password?token=${token}&email=${encodeURIComponent(newUser.email)}`;
        const roleSpecificTips = getRoleSpecificTips(newUser.role);
        const text = `Welcome, ${newUser.name}! Your request to join KalaKrut as a/an ${String(newUser.role).toLowerCase().replace('_', ' ')} has been approved. To get started, please set a password for your account by visiting the following link. This link is valid for the next 24 hours. ${setPasswordLink}`;
        
        const emailTemplate = await prismaClient.emailTemplate.findUnique({
            where: { type: 'ACCOUNT_ACTIVATION' },
        });

        let emailResult;

        if (!emailTemplate) {
            console.error('Account activation email template not found. Sending plain text email instead.');
            emailResult = await sendEmail(newUser.email, 'Welcome to KalaKrut!', text, text);
        } else {
          const subject = emailTemplate.subject;
          let html = emailTemplate.body;
          html = html.replace(/{{name}}/g, newUser.name);
          html = html.replace(/{{role}}/g, String(newUser.role).toLowerCase().replace('_', ' '));
          html = html.replace(/{{link}}/g, setPasswordLink);
          html = html.replace(/{{resetLink}}/g, setPasswordLink); // Fallback for resetLink
          html = html.replace(/{{roleSpecificTips}}/g, roleSpecificTips);

          emailResult = await sendEmail(newUser.email, subject, text, html);
        }
        if (emailResult?.success) {
            res.status(201).json({
                message: 'User created successfully and a welcome email with a password setup link has been sent.',
                user: newUser,
                emailStatus: 'SENT',
                airdropTx: airdropTx,
            });
        } else {
            const emailError = typeof emailResult?.error === 'string' ? emailResult.error : 'Email provider rejected request.';
            console.error(`Failed to send welcome email for user ${newUser.email}: ${emailError}`);
            res.status(207).json({
                message: 'User created successfully, but the welcome email could not be sent.',
                user: newUser,
                emailStatus: 'FAILED',
                emailError: emailError,
                airdropTx: airdropTx,
            });
        }

    } catch (error) {
        if (error.code === 'P2002') { 
            return res.status(409).json({ error: 'A user with this email already exists.' });
        }
        console.error('Failed to approve join request:', error);
        res.status(500).json({ error: 'Failed to approve join request', details: error.message });
    }
});

// Deny a join request
router.post('/admin/deny/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const updatedRequest = await prismaClient.joinRequest.update({
            where: { id },
            data: { status: 'DENIED' },
        });

        if (!updatedRequest) {
            return res.status(404).json({ error: 'Join request not found' });
        }

        const subject = 'Update on your KalaKrut Join Request';
        const text = `Hi ${updatedRequest.name},\n\nThank you for your interest in joining KalaKrut. After careful review, we've decided not to move forward with your request at this time.\n\nWe appreciate you taking the time to apply.\n\nRegards,\nThe KalaKrut Team`;
        
        await sendEmail(updatedRequest.email, subject, text, `<p>${text.replace(/\n/g, '<br>')}</p>`);

        res.json({ message: 'Join request denied and user has been notified.' });
    } catch (error) {
        if (error.code === 'P2025') { // Prisma's 'Record to update not found' error
            return res.status(404).json({ error: 'Join request not found' });
        }
        console.error('Failed to deny join request:', error);
        res.status(500).json({ error: 'Failed to deny join request. Please check server logs for details.', details: error.message });
    }
});

// Delete a join request (Admin)
router.delete('/admin/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prismaClient.joinRequest.delete({
            where: { id },
        });
        res.status(204).send();
    } catch (error) {
        if (error.code === 'P2025') { // Prisma's record not found error
            return res.status(404).json({ error: 'Join request not found' });
        }
        console.error('Failed to delete join request:', error);
        res.status(500).json({ error: 'Failed to delete join request', details: error.message });
    }
});


module.exports = router;
