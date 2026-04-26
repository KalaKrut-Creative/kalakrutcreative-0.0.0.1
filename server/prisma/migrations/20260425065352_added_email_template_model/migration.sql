/*
  Warnings:

  - The primary key for the `_EscrowContractToUser` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `_SignedContracts` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - A unique constraint covering the columns `[A,B]` on the table `_EscrowContractToUser` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[A,B]` on the table `_SignedContracts` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "_EscrowContractToUser" DROP CONSTRAINT "_EscrowContractToUser_AB_pkey";

-- AlterTable
ALTER TABLE "_SignedContracts" DROP CONSTRAINT "_SignedContracts_AB_pkey";

-- CreateTable
CREATE TABLE "EmailTemplate" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmailTemplate_type_key" ON "EmailTemplate"("type");

-- CreateIndex
CREATE UNIQUE INDEX "_EscrowContractToUser_AB_unique" ON "_EscrowContractToUser"("A", "B");

-- CreateIndex
CREATE UNIQUE INDEX "_SignedContracts_AB_unique" ON "_SignedContracts"("A", "B");
