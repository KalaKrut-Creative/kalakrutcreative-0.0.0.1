
const { PrismaClient } = require('./src/generated/client');
const prisma = new PrismaClient();

const userEmail = process.argv[2];

if (!userEmail) {
  console.error('Please provide an email address as a command-line argument.');
  console.error('Usage: node server/reset-user.js your-email@example.com');
  process.exit(1);
}

async function resetUser(email) {
  console.log(`Attempting to reset all database records for email: ${email}`);
  try {
    // Find the user to get their ID. This is the central piece of information.
    const userToDelete = await prisma.user.findUnique({ where: { email } });
    const userId = userToDelete?.id;

    // Delete records that only depend on the email address, regardless of user existence
    await prisma.joinRequest.deleteMany({ where: { email } });
    console.log('Cleaned up JoinRequest records.');
    await prisma.emailLog.deleteMany({ where: { recipient: email } });
    console.log('Cleaned up EmailLog records.');
    await prisma.passwordResetToken.deleteMany({ where: { identifier: email } });
    console.log('Cleaned up PasswordResetToken records.');

    if (userId) {
      console.log(`User found (ID: ${userId}). Deleting all user-associated data...`);

      // Delete all related profiles. These depend on the userId.
      await prisma.artistProfile.deleteMany({ where: { userId } });
      await prisma.venueProfile.deleteMany({ where: { userId } });
      await prisma.sponsorProfile.deleteMany({ where: { userId } });
      await prisma.organizerProfile.deleteMany({ where: { userId } });
      await prisma.serviceProviderProfile.deleteMany({ where: { userId } });
      await prisma.revellerProfile.deleteMany({ where: { userId } });
      await prisma.daoMemberProfile.deleteMany({ where: { userId } });
      await prisma.humanResources.deleteMany({ where: { userId } });
      console.log('Cleaned up associated user profiles.');

      // Delete other related records
      await prisma.onboardingRequest.deleteMany({ where: { userId } });
      await prisma.lead.deleteMany({ where: { userId } });
      console.log('Cleaned up associated onboarding and lead records.');
      
      // Finally, delete the user itself
      await prisma.user.delete({ where: { id: userId } });
      console.log('User record deleted.');

    } else {
      console.log('No user record found for this email. Cleanup of non-user records is complete.');
    }

    console.log(`✅ Successfully reset all database records for ${email}. You can now use this email again.`);

  } catch (error) {
    // Catch any unexpected errors, like if the database is down.
    console.error(`❌ An unexpected error occurred while resetting state for ${email}:`, error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

resetUser(userEmail);
