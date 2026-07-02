const express = require('express');
const { PrismaClient, UserRole } = require('@prisma/client');
const { z } = require('zod');
const crypto = require('crypto');
const notificationService = require('../services/notificationService.js');
const { requireAuth, requireRole } = require('../middleware.js');

const router = express.Router();
const prismaClient = new PrismaClient();

// Validation schema for profile updates, adapted from the original file
const profileUpdateSchema = z.object({
    name: z.string().optional(),
    avatar: z.string().url().optional(),
    location: z.string().optional(),
    website: z.string().url().optional().or(z.literal('')),
    tags: z.array(z.string()).optional(),
    artistName: z.string().optional(),
    genre: z.string().optional(),
    bio: z.string().optional(),
    techRiderUrl: z.string().url().optional().or(z.literal('')),
    portfolioUrl: z.string().url().optional().or(z.literal('')),
    venueName: z.string().optional(),
    bookingEmail: z.string().email().optional(),
    capacity: z.number().int().positive().optional(),
    amenities: z.array(z.string()).optional(),
    address: z.string().optional(),
    sponsorName: z.string().optional(),
    sponsorshipTier: z.string().optional(),
    companyName: z.string().optional(),
    focusAreas: z.array(z.string()).optional(),
    organizerName: z.string().optional(),
    organization: z.string().optional(),
    pastEvents: z.array(z.string()).optional(),
    serviceProviderName: z.string().optional(),
    serviceType: z.string().optional(),
    rate: z.string().optional(),
    availability: z.string().optional(),
    interests: z.array(z.string()).optional(),
});


// Enhanced route to get users. Can filter by role or walletAddress.
router.get('/', async (req, res) => {
  const { role, walletAddress } = req.query;

  const where = {};
  if (role) {
    if (Object.values(UserRole).includes(role)) {
      where.role = role;
    } else {
      return res.status(400).json({ error: 'Invalid user role provided.' });
    }
  }

  if (walletAddress) {
    where.accounts = {
      some: {
        provider: 'ethereum',
        providerAccountId: walletAddress,
      },
    };
  }

  try {
    const users = await prismaClient.user.findMany({
      where,
      include: {
        artistProfile: true,
        venueProfile: true,
        sponsorProfile: true,
        organizerProfile: true,
        serviceProviderProfile: true,
        revellerProfile: true,
        accounts: true, // Also include accounts to get wallet address if needed
      },
    });
    res.json(users);
  } catch (error) {
    console.error("Failed to fetch users:", error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Get a single user by ID, including all their profile data
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const user = await prismaClient.user.findUnique({
      where: { id },
      include: {
        artistProfile: true,
        venueProfile: true,
        sponsorProfile: true,
        organizerProfile: true,
        serviceProviderProfile: true,
        revellerProfile: true,
      }
    });
    if (user) {
      res.json(user);
    } else {
      res.status(404).json({ error: 'User not found' });
    }
  } catch (error) {
    console.error(`Failed to fetch user ${id}:`, error);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// Create a new user
router.post('/', requireAuth, requireRole(UserRole.ADMIN), async (req, res) => {
  const { email, name, role } = req.body; // Added role
  if (!email || !name || !role) {
      return res.status(400).json({ error: 'Email, name, and role are required.' });
  }
  if (!Object.values(UserRole).includes(role)) {
      return res.status(400).json({ error: 'Invalid user role provided.'});
  }

  try {
    const newUser = await prismaClient.user.create({
      data: {
        email,
        name,
        role,
        // password, // Note: In a real app, you should hash the password
      },
    });
    res.status(201).json(newUser);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Email already in use' });
    }
    console.error("Failed to create user:", error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

/**
 * Enhanced route to update a user's profile based on their role.
 * This replaces the logic from the misplaced `pages/api/profile.ts`.
 */
router.put('/:id', requireAuth, async (req, res) => {
    const { id } = req.params;
    if (req.user.id !== id && req.user.role !== UserRole.ADMIN) {
        return res.status(403).json({ error: 'Forbidden: You can only update your own profile.' });
    }

    // 1. Validate the incoming data
    const result = profileUpdateSchema.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({ message: 'Invalid data', errors: result.error.errors });
    }
    const data = result.data;

    try {
        // 2. Find the user to ensure they exist and to get their role
        const user = await prismaClient.user.findUnique({
            where: { id },
        });

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // 3. Prepare the update payload with role-specific logic
        const updatePayload = {
            name: data.name,
            avatar: data.avatar,
            location: data.location,
            website: data.website,
            tags: data.tags,

            ...(user.role === UserRole.ARTIST && {
                artistProfile: {
                    upsert: {
                        create: { artistName: data.artistName, genre: data.genre, bio: data.bio, techRiderUrl: data.techRiderUrl, portfolioUrl: data.portfolioUrl },
                        update: { artistName: data.artistName, genre: data.genre, bio: data.bio, techRiderUrl: data.techRiderUrl, portfolioUrl: data.portfolioUrl },
                    },
                },
            }),
            ...(user.role === UserRole.VENUE && {
                venueProfile: {
                    upsert: {
                        create: { venueName: data.venueName, bookingEmail: data.bookingEmail, capacity: data.capacity, amenities: data.amenities, address: data.address },
                        update: { venueName: data.venueName, bookingEmail: data.bookingEmail, capacity: data.capacity, amenities: data.amenities, address: data.address },
                    },
                },
            }),
            ...(user.role === UserRole.SPONSOR && {
                sponsorProfile: {
                    upsert: {
                        create: { sponsorName: data.sponsorName, companyName: data.companyName, website: data.website, focusAreas: data.focusAreas, sponsorshipTier: data.sponsorshipTier },
                        update: { sponsorName: data.sponsorName, companyName: data.companyName, website: data.website, focusAreas: data.focusAreas, sponsorshipTier: data.sponsorshipTier },
                    },
                },
            }),
            ...(user.role === UserRole.ORGANIZER && {
                organizerProfile: {
                    upsert: {
                        create: { organizerName: data.organizerName, organization: data.organization, pastEvents: data.pastEvents },
                        update: { organizerName: data.organizerName, organization: data.organization, pastEvents: data.pastEvents },
                    },
                },
            }),
            ...(user.role === UserRole.SERVICE_PROVIDER && {
                serviceProviderProfile: {
                    upsert: {
                        create: { serviceProviderName: data.serviceProviderName, serviceType: data.serviceType, rate: data.rate, availability: data.availability },
                        update: { serviceProviderName: data.serviceProviderName, serviceType: data.serviceType, rate: data.rate, availability: data.availability },
                    },
                },
            }),
            ...(user.role === UserRole.REVELLER && {
                revellerProfile: {
                    upsert: {
                        create: { interests: data.interests },
                        update: { interests: data.interests },
                    },
                },
            }),
        };

        // 4. Execute the update
        const updatedUser = await prismaClient.user.update({
            where: { id },
            data: updatePayload,
            include: { // Include all profiles to return the full, updated user object
                artistProfile: true,
                venueProfile: true,
                sponsorProfile: true,
                organizerProfile: true,
                serviceProviderProfile: true,
                revellerProfile: true,
            },
        });

        res.json(updatedUser);

    } catch (error) {
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'User not found during update' });
        }
        console.error(`Failed to update user ${id}:`, error);
        res.status(500).json({ error: 'Failed to update user' });
    }
});


// Delete a user
router.delete('/:id', requireAuth, requireRole(UserRole.ADMIN), async (req, res) => {
  const { id } = req.params;
  try {
    // Note: Deleting a user might require deleting related profile entries first
    // depending on the database schema's cascade rules.
    await prismaClient.user.delete({
      where: { id },
    });
    res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'User not found' });
    }
    console.error(`Failed to delete user ${id}:`, error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});


module.exports = router;