/*
  Warnings:

  - The primary key for the `_EscrowContractToUser` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `_SignedContracts` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - A unique constraint covering the columns `[A,B]` on the table `_EscrowContractToUser` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[A,B]` on the table `_SignedContracts` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `venue` to the `UrgentBookingVersion` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "UrgentBooking" ADD COLUMN     "eventEndDateTime" TIMESTAMP(3),
ADD COLUMN     "eventStartDateTime" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "UrgentBookingVersion" ADD COLUMN     "eventEndDateTime" TIMESTAMP(3),
ADD COLUMN     "eventStartDateTime" TIMESTAMP(3),
ADD COLUMN     "venue" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "_EscrowContractToUser" DROP CONSTRAINT "_EscrowContractToUser_AB_pkey";

-- AlterTable
ALTER TABLE "_SignedContracts" DROP CONSTRAINT "_SignedContracts_AB_pkey";

-- CreateIndex
CREATE UNIQUE INDEX "_EscrowContractToUser_AB_unique" ON "_EscrowContractToUser"("A", "B");

-- CreateIndex
CREATE UNIQUE INDEX "_SignedContracts_AB_unique" ON "_SignedContracts"("A", "B");
