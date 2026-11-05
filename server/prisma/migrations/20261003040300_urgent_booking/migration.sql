/*
  Warnings:

  - Added the required column `updatedAt` to the `UrgentBooking` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "UrgentBookingStatus" AS ENUM ('DRAFT', 'PENDING_ACCEPTANCE', 'IN_PROGRESS', 'WORK_SUBMITTED', 'COMPLETED', 'REJECTED');

-- AlterTable
ALTER TABLE "CollabProposal" ADD COLUMN     "serviceAgreement" TEXT,
ALTER COLUMN "contractContent" DROP NOT NULL;

-- AlterTable
ALTER TABLE "UrgentBooking" ADD COLUMN     "status" "UrgentBookingStatus" NOT NULL DEFAULT 'DRAFT',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL,
ALTER COLUMN "message" DROP NOT NULL;
