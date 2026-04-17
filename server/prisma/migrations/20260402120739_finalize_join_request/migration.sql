/*
  Warnings:

  - You are about to drop the column `bio` on the `JoinRequest` table. All the data in the column will be lost.
  - You are about to drop the column `location` on the `JoinRequest` table. All the data in the column will be lost.
  - You are about to drop the column `musicBrainzId` on the `JoinRequest` table. All the data in the column will be lost.
  - Made the column `formData` on table `JoinRequest` required. This step will fail if there are existing NULL values in that column.
  - Made the column `role` on table `JoinRequest` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "JoinRequest" DROP COLUMN "bio",
DROP COLUMN "location",
DROP COLUMN "musicBrainzId",
ALTER COLUMN "formData" SET NOT NULL,
ALTER COLUMN "role" SET NOT NULL;
