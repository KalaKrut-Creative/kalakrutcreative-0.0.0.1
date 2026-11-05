-- AlterEnum
ALTER TYPE "UrgentBookingStatus" ADD VALUE 'NEGOTIATION';

-- DropForeignKey
ALTER TABLE "Message" DROP CONSTRAINT "Message_proposalId_fkey";

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "urgentBookingId" TEXT,
ALTER COLUMN "proposalId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "_EscrowContractToUser" ADD CONSTRAINT "_EscrowContractToUser_AB_pkey" PRIMARY KEY ("A", "B");

-- DropIndex
DROP INDEX "_EscrowContractToUser_AB_unique";

-- AlterTable
ALTER TABLE "_SignedContracts" ADD CONSTRAINT "_SignedContracts_AB_pkey" PRIMARY KEY ("A", "B");

-- DropIndex
DROP INDEX "_SignedContracts_AB_unique";

-- CreateIndex
CREATE INDEX "Message_urgentBookingId_idx" ON "Message"("urgentBookingId");

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "CollabProposal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_urgentBookingId_fkey" FOREIGN KEY ("urgentBookingId") REFERENCES "UrgentBooking"("id") ON DELETE SET NULL ON UPDATE CASCADE;
