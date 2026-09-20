/*
  Warnings:

  - A unique constraint covering the columns `[proposalId]` on the table `EscrowContract` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `artistId` to the `SubmittedWork` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ProposalStatus" ADD VALUE 'FUNDED';
ALTER TYPE "ProposalStatus" ADD VALUE 'DENIED';

-- AlterTable
ALTER TABLE "EscrowContract" ADD COLUMN     "proposalId" TEXT;

-- AlterTable
ALTER TABLE "SubmittedWork" ADD COLUMN     "artistId" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "EscrowContract_proposalId_key" ON "EscrowContract"("proposalId");

-- AddForeignKey
ALTER TABLE "SubmittedWork" ADD CONSTRAINT "SubmittedWork_artistId_fkey" FOREIGN KEY ("artistId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
