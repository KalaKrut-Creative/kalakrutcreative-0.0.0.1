/*
  Warnings:

  - The primary key for the `_EscrowContractToUser` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `_SignedContracts` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - A unique constraint covering the columns `[email]` on the table `HumanResources` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[A,B]` on the table `_EscrowContractToUser` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[A,B]` on the table `_SignedContracts` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `email` to the `HumanResources` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "HumanResources" ADD COLUMN     "avatar" TEXT,
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'USD',
ADD COLUMN     "department" TEXT,
ADD COLUMN     "designation" TEXT,
ADD COLUMN     "duties" TEXT[],
ADD COLUMN     "email" TEXT NOT NULL,
ADD COLUMN     "hoursWorked" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastActive" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "leavesAccrued" INTEGER NOT NULL DEFAULT 20,
ADD COLUMN     "leavesUsed" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "monthlyTasks" TEXT[],
ADD COLUMN     "normalHours" INTEGER NOT NULL DEFAULT 160,
ADD COLUMN     "overtimeHours" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "overtimePaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "taxDeductions" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "_EscrowContractToUser" DROP CONSTRAINT "_EscrowContractToUser_AB_pkey";

-- AlterTable
ALTER TABLE "_SignedContracts" DROP CONSTRAINT "_SignedContracts_AB_pkey";

-- CreateIndex
CREATE UNIQUE INDEX "HumanResources_email_key" ON "HumanResources"("email");

-- CreateIndex
CREATE UNIQUE INDEX "_EscrowContractToUser_AB_unique" ON "_EscrowContractToUser"("A", "B");

-- CreateIndex
CREATE UNIQUE INDEX "_SignedContracts_AB_unique" ON "_SignedContracts"("A", "B");
