const express = require('express');
const { PrismaClient, UserRole } = require('@prisma/client');
const { z } = require('zod');
const crypto = require('crypto');
const notificationService = require('../services/notificationService.js');
const { requireAuth, requireRole } = require('../middleware.js');

const router = express.Router();
const prismaClient = new PrismaClient();

// Validation schema for profile updates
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


// SECURED: Listing users is now restricted to Admins only.
router.get('/', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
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
        accounts: true,
      },
    });
    res.json(users);
  } catch (error) {
    console.error("Failed to fetch users:", error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// SECURED: Users can get their own profile, Admins can get any.
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  
  // Authorization check
  if (req.user.id !== id && req.user.role !== 'ADMIN' && req.user.role !== 'SYSTEM_ADMIN_LIVE') {
      return res.status(403).json({ error: 'Forbidden: You can only view your own profile.' });
  }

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

// CONFIRMED SECURE: Creating a user is restricted to Admins.
router.post('/', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
  const { email, name, role } = req.body;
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

// CONFIRMED SECURE: Users can update themselves, Admins can update anyone.
router.put('/:id', requireAuth, async (req, res) => {
    const { id } = req.params;
    if (req.user.id !== id && req.user.role !== 'ADMIN' && req.user.role !== 'SYSTEM_ADMIN_LIVE') {
        return res.status(403).json({ error: 'Forbidden: You can only update your own profile.' });
    }

    const result = profileUpdateSchema.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({ message: 'Invalid data', errors: result.error.errors });
    }
    const data = result.data;

    try {
        const user = await prismaClient.user.findUnique({ where: { id } });

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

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

        const updatedUser = await prismaClient.user.update({
            where: { id },
            data: updatePayload,
            include: { 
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


// CONFIRMED SECURE: Deleting a user is restricted to Admins.
router.delete('/:id', requireAuth, requireRole(['ADMIN', 'SYSTEM_ADMIN_LIVE']), async (req, res) => {
  const { id } = req.params;
  try {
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