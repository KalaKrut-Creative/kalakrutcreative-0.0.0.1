-- AlterTable
ALTER TABLE "_EscrowContractToUser" ADD CONSTRAINT "_EscrowContractToUser_AB_pkey" PRIMARY KEY ("A", "B");

-- DropIndex
DROP INDEX "_EscrowContractToUser_AB_unique";

-- AlterTable
ALTER TABLE "_SignedContracts" ADD CONSTRAINT "_SignedContracts_AB_pkey" PRIMARY KEY ("A", "B");

-- DropIndex
DROP INDEX "_SignedContracts_AB_unique";

-- CreateTable
CREATE TABLE "UrgentBookingVersion" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedBy" TEXT NOT NULL,
    "eventName" TEXT NOT NULL,
    "eventDate" TIMESTAMP(3) NOT NULL,
    "budget" DOUBLE PRECISION NOT NULL,
    "eventDescription" TEXT,
    "serviceAgreementContent" TEXT,

    CONSTRAINT "UrgentBookingVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UrgentBookingVersion_bookingId_idx" ON "UrgentBookingVersion"("bookingId");

-- CreateIndex
CREATE UNIQUE INDEX "UrgentBookingVersion_bookingId_version_key" ON "UrgentBookingVersion"("bookingId", "version");

-- AddForeignKey
ALTER TABLE "UrgentBookingVersion" ADD CONSTRAINT "UrgentBookingVersion_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "UrgentBooking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
