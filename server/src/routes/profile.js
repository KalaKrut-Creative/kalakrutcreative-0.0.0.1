const express = require('express');
const { getPrisma } = require('../db.js');
const { isAuthenticated } = require('../middleware.js');

const profileRouter = express.Router();

// Helper to safely parse wallet address
const parseWalletAddress = (walletAddress) => {
  if (typeof walletAddress === 'string' && walletAddress.trim() !== '') {
    return walletAddress.trim();
  }
  return null;
};

// Helper to safely split comma-separated strings into an array
const parseStringArray = (str) => {
  if (typeof str === 'string' && str.trim() !== '') {
    return str.split(',').map(item => item.trim());
  }
  return [];
};

profileRouter.put('/', isAuthenticated, async (req, res) => {
  const { id, role } = req.user;
  const formData = req.body;

  const prisma = getPrisma();

  try {
    await prisma.$transaction(async (tx) => {
      // 1. Update the base User model with common fields
      await tx.user.update({
        where: { id },
        data: {
          name: formData.name || formData.stageName || formData.venueName || formData.sponsorName || formData.organizerName || formData.serviceProviderName || req.user.name,
          location: formData.location || req.user.location,
          website: formData.website || req.user.website,
          walletAddress: parseWalletAddress(formData.walletAddress) || req.user.walletAddress,
        },
      });

      // 2. Update the role-specific profile model based on the schema
      switch (role) {
        case 'ARTIST':
          await tx.artistProfile.update({
            where: { userId: id },
            data: {
              artistName: formData.stageName, // Form: stageName -> DB: artistName
              genre: formData.genres, // Form: genres (string) -> DB: genre (String?)
              bio: formData.bio,
              portfolioUrl: formData.portfolioUrl,
              musicBrainzId: formData.musicBrainzId,
              // techRiderUrl is in schema but not form, so it cannot be updated here
            },
          });
          break;
        case 'VENUE':
          await tx.venueProfile.update({
            where: { userId: id },
            data: {
              venueName: formData.venueName,
              companyName: formData.companyName,
              companyRegistrationDetails: formData.companyRegistrationDetails,
              location: formData.location, // Added as per schema
              capacity: formData.capacity ? parseInt(formData.capacity, 10) : null,
              amenities: parseStringArray(formData.amenities),
              // bookingEmail, address are in schema but not form
            },
          });
          break;
        case 'SPONSOR':
          await tx.sponsorProfile.update({
            where: { userId: id },
            data: {
              sponsorName: formData.sponsorName,
              companyName: formData.companyName,
              companyRegistrationDetails: formData.companyRegistrationDetails,
              sponsorType: formData.sponsorType,
              website: formData.website, // Added as per schema
              focusAreas: parseStringArray(formData.sponsorshipInterests), // Form: sponsorshipInterests -> DB: focusAreas
              // sponsorshipTier is in schema but not form
            },
          });
          break;
        case 'ORGANIZER':
          await tx.organizerProfile.update({
            where: { userId: id },
            data: {
              organizerName: formData.organizerName,
              organization: formData.organization,
              companyName: formData.companyName,
              companyRegistrationDetails: formData.companyRegistrationDetails,
              pastEvents: parseStringArray(formData.pastEvents),
            },
          });
          break;
        case 'SERVICE_PROVIDER':
          await tx.serviceProviderProfile.update({
            where: { userId: id },
            data: {
              serviceProviderName: formData.serviceProviderName,
              companyName: formData.companyName,
              companyRegistrationDetails: formData.companyRegistrationDetails,
              serviceType: formData.serviceType,
              rate: formData.rate,
              availability: formData.availability,
            },
          });
          break;
        case 'REVELLER':
          await tx.revellerProfile.update({
            where: { userId: id },
            data: {
              interests: parseStringArray(formData.interests),
            },
          });
          break;
        default:
          // Do nothing for other roles like ADMIN, DAO_MEMBER, etc.
          break;
      }
    });

    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    console.error('Profile update failed:', error);
    res.status(500).json({ error: 'Failed to update profile.', details: error.message });
  }
});

module.exports = profileRouter;
