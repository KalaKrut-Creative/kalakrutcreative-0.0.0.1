/*
  Warnings:

  - The primary key for the `_EscrowContractToUser` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `_SignedContracts` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - A unique constraint covering the columns `[transactionId]` on the table `RosterSubscription` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[transactionId]` on the table `UrgentBooking` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[A,B]` on the table `_EscrowContractToUser` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[A,B]` on the table `_SignedContracts` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterEnum
ALTER TYPE "UrgentBookingStatus" ADD VALUE 'CONFIRMED';

-- AlterTable
ALTER TABLE "RosterSubscription" ADD COLUMN     "transactionId" TEXT;

-- AlterTable
ALTER TABLE "UrgentBooking" ADD COLUMN     "transactionId" TEXT;

-- AlterTable
ALTER TABLE "_EscrowContractToUser" DROP CONSTRAINT "_EscrowContractToUser_AB_pkey";

-- AlterTable
ALTER TABLE "_SignedContracts" DROP CONSTRAINT "_SignedContracts_AB_pkey";

-- CreateIndex
CREATE UNIQUE INDEX "RosterSubscription_transactionId_key" ON "RosterSubscription"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "UrgentBooking_transactionId_key" ON "UrgentBooking"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "_EscrowContractToUser_AB_unique" ON "_EscrowContractToUser"("A", "B");

-- CreateIndex
CREATE UNIQUE INDEX "_SignedContracts_AB_unique" ON "_SignedContracts"("A", "B");

-- AddForeignKey
ALTER TABLE "UrgentBooking" ADD CONSTRAINT "UrgentBooking_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "FiatTransaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterSubscription" ADD CONSTRAINT "RosterSubscription_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "FiatTransaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
