/*
  Warnings:

  - You are about to drop the `Proposal` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "HRStatus" AS ENUM ('ACTIVE', 'ON_LEAVE', 'INACTIVE');

-- DropForeignKey
ALTER TABLE "EscrowContract" DROP CONSTRAINT "EscrowContract_contractId_fkey";

-- DropForeignKey
ALTER TABLE "Proposal" DROP CONSTRAINT "Proposal_proposerId_fkey";

-- DropForeignKey
ALTER TABLE "Vote" DROP CONSTRAINT "Vote_proposalId_fkey";

-- AlterTable
ALTER TABLE "EscrowContract" ALTER COLUMN "contractId" DROP NOT NULL,
ALTER COLUMN "escrowAddress" DROP NOT NULL;

-- DropTable
DROP TABLE "Proposal";

-- CreateTable
CREATE TABLE "HumanResources" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "status" "HRStatus" NOT NULL DEFAULT 'ACTIVE',
    "joinDate" TIMESTAMP(3) NOT NULL,
    "salary" DOUBLE PRECISION NOT NULL,
    "tasksAssigned" TEXT[],
    "userId" TEXT,

    CONSTRAINT "HumanResources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DAOProposal" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "ProposalStatus" NOT NULL DEFAULT 'PENDING',
    "proposerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DAOProposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollabProposal" (
    "id" TEXT NOT NULL,
    "eventName" TEXT NOT NULL,
    "artistId" TEXT NOT NULL,
    "artistName" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "budget" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "sentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentType" TEXT NOT NULL,
    "milestones" JSONB,
    "contractContent" TEXT NOT NULL,
    "isUrgent" BOOLEAN NOT NULL DEFAULT false,
    "receiverNote" TEXT,
    "proposerId" TEXT NOT NULL,
    "escrowId" TEXT,

    CONSTRAINT "CollabProposal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HumanResources_userId_key" ON "HumanResources"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CollabProposal_escrowId_key" ON "CollabProposal"("escrowId");

-- AddForeignKey
ALTER TABLE "HumanResources" ADD CONSTRAINT "HumanResources_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DAOProposal" ADD CONSTRAINT "DAOProposal_proposerId_fkey" FOREIGN KEY ("proposerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollabProposal" ADD CONSTRAINT "CollabProposal_proposerId_fkey" FOREIGN KEY ("proposerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollabProposal" ADD CONSTRAINT "CollabProposal_escrowId_fkey" FOREIGN KEY ("escrowId") REFERENCES "EscrowContract"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vote" ADD CONSTRAINT "Vote_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "DAOProposal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EscrowContract" ADD CONSTRAINT "EscrowContract_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract"("id") ON DELETE SET NULL ON UPDATE CASCADE;
