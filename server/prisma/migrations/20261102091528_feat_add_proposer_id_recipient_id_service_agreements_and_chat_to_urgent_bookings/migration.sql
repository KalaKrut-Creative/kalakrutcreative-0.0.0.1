/*
  Warnings:

  - You are about to drop the column `urgentBookingId` on the `Message` table. All the data in the column will be lost.
  - You are about to drop the column `artistId` on the `UrgentBooking` table. All the data in the column will be lost.
  - You are about to drop the column `eventType` on the `UrgentBooking` table. All the data in the column will be lost.
  - You are about to drop the column `message` on the `UrgentBooking` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `UrgentBooking` table. All the data in the column will be lost.
  - The primary key for the `_EscrowContractToUser` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `_SignedContracts` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - A unique constraint covering the columns `[serviceAgreementId]` on the table `UrgentBooking` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[A,B]` on the table `_EscrowContractToUser` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[A,B]` on the table `_SignedContracts` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `eventName` to the `UrgentBooking` table without a default value. This is not possible if the table is not empty.
  - Added the required column `proposerId` to the `UrgentBooking` table without a default value. This is not possible if the table is not empty.
  - Added the required column `recipientId` to the `UrgentBooking` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
ALTER TYPE "UrgentBookingStatus" ADD VALUE 'CANCELLED';

-- DropForeignKey
ALTER TABLE "Message" DROP CONSTRAINT "Message_urgentBookingId_fkey";

-- DropForeignKey
ALTER TABLE "UrgentBooking" DROP CONSTRAINT "UrgentBooking_artistId_fkey";

-- DropForeignKey
ALTER TABLE "UrgentBooking" DROP CONSTRAINT "UrgentBooking_userId_fkey";

-- DropIndex
DROP INDEX "Message_urgentBookingId_idx";

-- AlterTable
ALTER TABLE "Message" DROP COLUMN "urgentBookingId";

-- AlterTable
ALTER TABLE "UrgentBooking" DROP COLUMN "artistId",
DROP COLUMN "eventType",
DROP COLUMN "message",
DROP COLUMN "userId",
ADD COLUMN     "eventDescription" TEXT,
ADD COLUMN     "eventName" TEXT NOT NULL,
ADD COLUMN     "proposerId" TEXT NOT NULL,
ADD COLUMN     "recipientId" TEXT NOT NULL,
ADD COLUMN     "serviceAgreementId" TEXT;

-- AlterTable
ALTER TABLE "_EscrowContractToUser" DROP CONSTRAINT "_EscrowContractToUser_AB_pkey";

-- AlterTable
ALTER TABLE "_SignedContracts" DROP CONSTRAINT "_SignedContracts_AB_pkey";

-- CreateTable
CREATE TABLE "ServiceAgreement" (
    "id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceAgreement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UrgentBookingChatMessage" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "senderId" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,

    CONSTRAINT "UrgentBookingChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UrgentBookingChatMessage_bookingId_idx" ON "UrgentBookingChatMessage"("bookingId");

-- CreateIndex
CREATE UNIQUE INDEX "UrgentBooking_serviceAgreementId_key" ON "UrgentBooking"("serviceAgreementId");

-- CreateIndex
CREATE UNIQUE INDEX "_EscrowContractToUser_AB_unique" ON "_EscrowContractToUser"("A", "B");

-- CreateIndex
CREATE UNIQUE INDEX "_SignedContracts_AB_unique" ON "_SignedContracts"("A", "B");

-- AddForeignKey
ALTER TABLE "UrgentBooking" ADD CONSTRAINT "UrgentBooking_proposerId_fkey" FOREIGN KEY ("proposerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UrgentBooking" ADD CONSTRAINT "UrgentBooking_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UrgentBooking" ADD CONSTRAINT "UrgentBooking_serviceAgreementId_fkey" FOREIGN KEY ("serviceAgreementId") REFERENCES "ServiceAgreement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UrgentBookingChatMessage" ADD CONSTRAINT "UrgentBookingChatMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UrgentBookingChatMessage" ADD CONSTRAINT "UrgentBookingChatMessage_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "UrgentBooking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
