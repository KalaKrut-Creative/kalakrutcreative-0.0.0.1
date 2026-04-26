/*
  Warnings:

  - A unique constraint covering the columns `[walletAddress]` on the table `User` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "JoinRequest_walletAddress_key";

-- AlterTable
ALTER TABLE "OrganizerProfile" ADD COLUMN     "companyName" TEXT,
ADD COLUMN     "companyRegistrationDetails" TEXT;

-- AlterTable
ALTER TABLE "ServiceProviderProfile" ADD COLUMN     "companyName" TEXT,
ADD COLUMN     "companyRegistrationDetails" TEXT;

-- AlterTable
ALTER TABLE "SponsorProfile" ADD COLUMN     "companyRegistrationDetails" TEXT,
ADD COLUMN     "sponsorType" TEXT;

-- AlterTable
ALTER TABLE "VenueProfile" ADD COLUMN     "companyName" TEXT,
ADD COLUMN     "companyRegistrationDetails" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_walletAddress_key" ON "User"("walletAddress");
