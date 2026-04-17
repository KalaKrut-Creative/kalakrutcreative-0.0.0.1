-- AlterTable
ALTER TABLE "ArtistProfile" ADD COLUMN     "musicBrainzId" TEXT;

-- AlterTable
ALTER TABLE "JoinRequest"
ADD COLUMN     "formData" JSONB,
ADD COLUMN     "role" "UserRole",
ALTER COLUMN "walletAddress" DROP NOT NULL;

-- AlterTable
ALTER TABLE "_EscrowContractToUser" DROP CONSTRAINT "_EscrowContractToUser_AB_pkey";

-- AlterTable
ALTER TABLE "_SignedContracts" DROP CONSTRAINT "_SignedContracts_AB_pkey";

-- CreateIndex
CREATE UNIQUE INDEX "_EscrowContractToUser_AB_unique" ON "_EscrowContractToUser"("A", "B");

-- CreateIndex
CREATE UNIQUE INDEX "_SignedContracts_AB_unique" ON "_SignedContracts"("A", "B");
