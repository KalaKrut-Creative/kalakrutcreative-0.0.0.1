/*
  Warnings:

  - You are about to drop the column `userId` on the `Lead` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[ownerId,name]` on the table `Lead` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `name` to the `Lead` table without a default value. This is not possible if the table is not empty.
  - Added the required column `ownerId` to the `Lead` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "Lead" DROP CONSTRAINT "Lead_userId_fkey";

-- DropIndex
DROP INDEX "Lead_userId_idx";

-- AlterTable
ALTER TABLE "Lead" DROP COLUMN "userId",
ADD COLUMN     "bio" TEXT,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "name" TEXT NOT NULL,
ADD COLUMN     "ownerId" TEXT NOT NULL,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "source" TEXT,
ADD COLUMN     "website" TEXT,
ALTER COLUMN "status" SET DEFAULT 'NEW',
ALTER COLUMN "query" DROP NOT NULL,
ALTER COLUMN "results" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "Lead_ownerId_idx" ON "Lead"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_ownerId_name_key" ON "Lead"("ownerId", "name");

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
