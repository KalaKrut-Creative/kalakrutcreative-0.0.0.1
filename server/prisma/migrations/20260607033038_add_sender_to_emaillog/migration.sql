/*
  Warnings:

  - The primary key for the `_EscrowContractToUser` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `_SignedContracts` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - A unique constraint covering the columns `[A,B]` on the table `_EscrowContractToUser` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[A,B]` on the table `_SignedContracts` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `sender` to the `EmailLog` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `EmailLog` table without a default value. This is not possible if the table is not empty.
  - Added the required column `query` to the `Lead` table without a default value. This is not possible if the table is not empty.
  - Added the required column `results` to the `Lead` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "Lead_userId_key";

-- AlterTable
ALTER TABLE "EmailLog" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "emailType" TEXT,
ADD COLUMN     "sender" TEXT NOT NULL,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL,
ALTER COLUMN "sentAt" DROP NOT NULL,
ALTER COLUMN "sentAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "leadCollectionId" TEXT,
ADD COLUMN     "query" TEXT NOT NULL,
ADD COLUMN     "results" JSONB NOT NULL;

-- AlterTable
ALTER TABLE "_EscrowContractToUser" DROP CONSTRAINT "_EscrowContractToUser_AB_pkey";

-- AlterTable
ALTER TABLE "_SignedContracts" DROP CONSTRAINT "_SignedContracts_AB_pkey";

-- CreateTable
CREATE TABLE "LeadQuery" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "filters" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadQuery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadResult" (
    "id" TEXT NOT NULL,
    "leadQueryId" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "rationale" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadCollection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadCollection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadFeedback" (
    "id" TEXT NOT NULL,
    "leadResultId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "isRelevant" BOOLEAN NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadSyncJob" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "lastRun" TIMESTAMP(3),
    "nextRun" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadSyncJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LeadQuery_userId_idx" ON "LeadQuery"("userId");

-- CreateIndex
CREATE INDEX "LeadCollection_userId_idx" ON "LeadCollection"("userId");

-- CreateIndex
CREATE INDEX "LeadSyncJob_userId_idx" ON "LeadSyncJob"("userId");

-- CreateIndex
CREATE INDEX "Lead_userId_idx" ON "Lead"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "_EscrowContractToUser_AB_unique" ON "_EscrowContractToUser"("A", "B");

-- CreateIndex
CREATE UNIQUE INDEX "_SignedContracts_AB_unique" ON "_SignedContracts"("A", "B");

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_leadCollectionId_fkey" FOREIGN KEY ("leadCollectionId") REFERENCES "LeadCollection"("id") ON DELETE SET NULL ON UPDATE CASCADE;
