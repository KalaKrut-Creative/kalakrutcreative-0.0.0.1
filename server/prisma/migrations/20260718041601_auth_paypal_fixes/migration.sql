/*
  Warnings:

  - The primary key for the `_EscrowContractToUser` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `_SignedContracts` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - A unique constraint covering the columns `[proposalId]` on the table `DAOProposal` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[A,B]` on the table `_EscrowContractToUser` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[A,B]` on the table `_SignedContracts` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "AirdropStatus" AS ENUM ('PLANNED', 'ACTIVE', 'COMPLETED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "AirdropEligibilityCriterion" AS ENUM ('EARLY_ADOPTER', 'DAO_MEMBER', 'NFT_CREATOR', 'EVENT_ORGANIZER', 'BETA_TESTER', 'ADMIN_APPROVED');

-- AlterTable
ALTER TABLE "DAOProposal" ADD COLUMN     "proposalId" TEXT;

-- AlterTable
ALTER TABLE "_EscrowContractToUser" DROP CONSTRAINT "_EscrowContractToUser_AB_pkey";

-- AlterTable
ALTER TABLE "_SignedContracts" DROP CONSTRAINT "_SignedContracts_AB_pkey";

-- CreateTable
CREATE TABLE "Airdrop" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "AirdropStatus" NOT NULL DEFAULT 'PLANNED',
    "totalAmount" DECIMAL(65,30) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Airdrop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AirdropRecipient" (
    "id" TEXT NOT NULL,
    "airdropId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eligibilityCriterion" "AirdropEligibilityCriterion" NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL,
    "claimedAt" TIMESTAMP(3),
    "transactionHash" TEXT,

    CONSTRAINT "AirdropRecipient_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Airdrop_name_key" ON "Airdrop"("name");

-- CreateIndex
CREATE UNIQUE INDEX "AirdropRecipient_airdropId_userId_key" ON "AirdropRecipient"("airdropId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "DAOProposal_proposalId_key" ON "DAOProposal"("proposalId");

-- CreateIndex
CREATE UNIQUE INDEX "_EscrowContractToUser_AB_unique" ON "_EscrowContractToUser"("A", "B");

-- CreateIndex
CREATE UNIQUE INDEX "_SignedContracts_AB_unique" ON "_SignedContracts"("A", "B");

-- AddForeignKey
ALTER TABLE "AirdropRecipient" ADD CONSTRAINT "AirdropRecipient_airdropId_fkey" FOREIGN KEY ("airdropId") REFERENCES "Airdrop"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AirdropRecipient" ADD CONSTRAINT "AirdropRecipient_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
