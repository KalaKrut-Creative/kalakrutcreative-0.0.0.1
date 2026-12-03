const express = require('express');
const { getPrisma } = require('../db.js');
const { isAuthenticated } = require('../middleware.js');

const profileRouter = express.Router();
const prisma = getPrisma();

// Helper to safely parse wallet address
const parseWalletAddress = (walletAddress) => {
  if (typeof walletAddress === 'string' && walletAddress.trim() !== '') {
    return walletAddress.trim();
  }
  // Return null to clear the address, or undefined to leave it unchanged if not provided.
  return walletAddress === '' ? null : undefined;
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

  try {
    const updatedUser = await prisma.$transaction(async (tx) => {
      // 1. Prepare and update the base User model data
      const userData = {
        name: formData.name || formData.stageName || formData.venueName || formData.sponsorName || formData.organizerName || formData.serviceProviderName || req.user.name,
      };

      // Only add fields to the update payload if they were actually provided in the form.
      // This prevents accidentally overwriting existing data with null/undefined.
      if (formData.location !== undefined) userData.location = formData.location;
      if (formData.website !== undefined) userData.website = formData.website;
      if (formData.paypalEmail !== undefined) userData.paypalEmail = formData.paypalEmail;
      const parsedWallet = parseWalletAddress(formData.walletAddress);
      if (parsedWallet !== undefined) userData.walletAddress = parsedWallet;

      await tx.user.update({
        where: { id },
        data: userData,
      });

      // 2. Update the role-specific profile model based on the schema (PRESERVED)
      switch (role) {
        case 'ARTIST':
          await tx.artistProfile.update({
            where: { userId: id },
            data: {
              artistName: formData.stageName,
              genre: formData.genres,
              bio: formData.bio,
              portfolioUrl: formData.portfolioUrl,
              musicBrainzId: formData.musicBrainzId,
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
              location: formData.location,
              capacity: formData.capacity ? parseInt(formData.capacity, 10) : null,
              amenities: parseStringArray(formData.amenities),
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
              website: formData.website,
              focusAreas: parseStringArray(formData.sponsorshipInterests),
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
          break;
      }
      
      // 3. Fetch and return the complete, updated user object
      return tx.user.findUnique({
        where: { id },
        include: {
            artistProfile: true,
            venueProfile: true,
            sponsorProfile: true,
            organizerProfile: true,
            serviceProviderProfile: true,
            daoMemberProfile: true,
            daoGovernorProfile: true,
            revellerProfile: true,
            adminProfile: true, // Included as requested
        },
      });
    });

    // Return the updated user object to the client to keep the UI in sync
    res.json(updatedUser);

  } catch (error) {
    console.error('Profile update failed:', error);
    res.status(500).json({ error: 'Failed to update profile.', details: error.message });
  }
});

module.exports = profileRouter;
