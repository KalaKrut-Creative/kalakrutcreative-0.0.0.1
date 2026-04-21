const express = require('express');
const bcrypt = require('bcryptjs');
const { sendEmail } = require('../send-email.js');

const router = express.Router();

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


// --- PUBLIC ROUTES ---

// Get a single join request by ID
// TODO: Secure this route to ensure only the user who created it or an admin can see it.
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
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
    const { getPrisma } = require('../db.js');
    const prismaClient = getPrisma();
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
      const { getPrisma } = require('../db.js');
      const prismaClient = getPrisma();
      const { email, name, walletAddress, role, formData } = req.body;
      const roleEnum = mapRoleToEnum(role);
      const normalizedWalletAddress = walletAddress?.toLowerCase();

      // Basic validation
      if (!email || !name || !walletAddress || !role || !roleEnum) {
        return res.status(400).json({ error: 'Missing or invalid required fields: email, name, walletAddress, role.', receivedRole: role });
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
        formData: formData || {},
        status: 'PENDING',
      };
  
      if (existingRequest) {
        // Case 1: Request already exists, handle based on status
        if (existingRequest.status === 'PENDING') {
          return res.status(409).json({ error: 'A join request with this email is already pending.' });
        }
  
        if (existingRequest.status === 'APPROVED') {
          return res.status(409).json({ error: 'A join request with this email has already been approved.' });
        }
  
        if (existingRequest.status === 'DENIED') {
          // Case 2: User is re-applying after being denied. Update the existing request.
          const updatedRequest = await prismaClient.joinRequest.update({
            where: { email },
            data: {
              ...requestData, // This will reset the status to PENDING
              updatedAt: new Date(),
            },
          });
          return res.status(200).json(updatedRequest);
        }

        // Fallback for any other existing status, preventing creation
        return res.status(409).json({ error: `A join request with this email already exists with status: ${existingRequest.status}.` });

      } else {
        // Case 3: No request exists. Create a new one.
        // This path is taken by new applicants AND by users whose request was deleted by an admin.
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
// TODO: Secure these routes with admin-only middleware

// Get all join requests
router.get('/admin/all', async (req, res) => {
    try {
        const { getPrisma } = require('../db.js');
        const prismaClient = getPrisma();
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
        const { getPrisma } = require('../db.js');
        const prismaClient = getPrisma();
        const joinRequest = await prismaClient.joinRequest.findUnique({
            where: { id },
        });

        if (!joinRequest || joinRequest.status !== 'PENDING') {
            return res.status(404).json({ error: 'Join request not found or has already been processed.' });
        }

        const tempPassword = Math.random().toString(36).slice(-8);
        const hashedPassword = await bcrypt.hash(tempPassword, 10);
        
        // Gracefully handle if formData is null or not an object
        const formData = typeof joinRequest.formData === 'object' && joinRequest.formData !== null ? joinRequest.formData : {};

        const newUser = await prismaClient.user.create({
            data: {
                email: joinRequest.email,
                name: joinRequest.name,
                password: hashedPassword,
                walletAddress: joinRequest.walletAddress,
                role: joinRequest.role || 'REVELLER', // Default to REVELLER if role is not set
                artistProfile: {
                    create: {
                        // Use the new formData field, providing fallbacks
                        bio: formData.bio || '',
                        location: formData.location || '',
                        musicBrainzId: formData.musicBrainzId || null,
                        verified: true, // Approval implies verification
                    },
                },
            },
            include: {
                artistProfile: true,
            },
        });

        if (joinRequest.walletAddress) {
          await prismaClient.account.upsert({
            where: {
              provider_providerAccountId: {
                provider: 'ethereum',
                providerAccountId: joinRequest.walletAddress.toLowerCase(),
              },
            },
            update: {
              userId: newUser.id,
              type: 'wallet',
            },
            create: {
              userId: newUser.id,
              type: 'wallet',
              provider: 'ethereum',
              providerAccountId: joinRequest.walletAddress.toLowerCase(),
            },
          });
        }

        await prismaClient.joinRequest.update({
            where: { id },
            data: { status: 'APPROVED' },
        });

        console.log(`User ${newUser.email} created with temporary password: ${tempPassword}`);

        // Send the welcome email using SendGrid
        try {
            const subject = 'Welcome to KalaKrut! Your Account is Ready.';
            const html = `<h1>Welcome, ${newUser.name}!</h1><p>Your request to join KalaKrut has been approved. You can now log in using the following credentials:</p><ul><li><strong>Email:</strong> ${newUser.email}</li><li><strong>Temporary Password:</strong> ${tempPassword}</li></ul><p>We recommend changing your password after your first login.</p><p>Welcome to the community!</p>`;
            const text = `Welcome, ${newUser.name}! Your request to join KalaKrut has been approved. You can now log in with email: ${newUser.email} and temporary password: ${tempPassword}`; 

            await sendEmail(
                newUser.email,
                process.env.SENDGRID_FROM_EMAIL || 'kalakrutconceptminers@gmail.com',
                subject,
                text,
                html
            );
            
            res.status(201).json({
                message: 'User created successfully and welcome email sent.',
                user: newUser,
            });

        } catch (emailError) {
            console.error("Failed to send welcome email:", emailError);
            // Still return success, but log the email failure.
            res.status(201).json({
                message: 'User created successfully, but failed to send welcome email.',
                user: newUser,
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
        const { getPrisma } = require('../db.js');
        const prismaClient = getPrisma();
        const joinRequest = await prismaClient.joinRequest.findUnique({
            where: { id },
        });

        if (!joinRequest || joinRequest.status !== 'PENDING') {
            return res.status(404).json({ error: 'Join request not found or has already been processed.' });
        }

        await prismaClient.joinRequest.update({
            where: { id },
            data: { status: 'DENIED' },
        });

        res.json({ message: 'Join request denied.' });
    } catch (error) {
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'Join request not found' });
        }
        console.error('Failed to deny join request:', error);
        res.status(500).json({ error: 'Failed to deny join request', details: error.message });
    }
});

// Delete a join request (Admin)
router.delete('/admin/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const { getPrisma } = require('../db.js');
        const prismaClient = getPrisma();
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