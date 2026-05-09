/*
  Warnings:

  - The `status` column on the `MarketplaceItem` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Changed the type of `type` on the `EmailTemplate` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "MarketplaceItemStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SOLD');

-- CreateEnum
CREATE TYPE "EmailTemplateType" AS ENUM ('ACCOUNT_ACTIVATION', 'JOIN_REQUEST_DENIED', 'PASSWORD_RESET', 'PROPOSAL_SUBMISSION', 'PROPOSAL_APPROVED', 'PROPOSAL_REJECTED', 'URGENT_BOOKING_SUBMITTED', 'URGENT_BOOKING_REQUEST_RECEIVED', 'URGENT_BOOKING_APPROVED', 'URGENT_BOOKING_REJECTED', 'DAO_PROPOSAL_SUBMITTED', 'DAO_PROPOSAL_RESULT', 'LEADGENIUSAI_SUBSCRIPTION_SUCCESS', 'ROSTER_SUBSCRIPTION_SUCCESS', 'DAO_MEMBERSHIP_SUCCESS', 'PAYPAL_PAYMENT_SUCCESS', 'PAYPAL_PAYMENT_FAILURE', 'WALLET_TRANSACTION_CONFIRMED', 'EVENT_CREATED', 'EVENT_TICKET_PURCHASED', 'EVENT_TICKET_SOLD', 'NFT_MINTED', 'NFT_TRANSFER', 'CONTRACT_FACTORY_CREATED', 'SMART_CONTRACT_DEPLOYED', 'MARKETPLACE_ITEM_SUBMITTED', 'MARKETPLACE_ITEM_FOR_APPROVAL', 'MARKETPLACE_ITEM_APPROVED', 'MARKETPLACE_ITEM_REJECTED');

-- AlterTable "EmailTemplate" - Manual data migration
-- 1. Add a temporary column with the new enum type
ALTER TABLE "EmailTemplate" ADD COLUMN "type_temp" "EmailTemplateType";

-- 2. Update the temporary column by casting the old string values
UPDATE "EmailTemplate" SET "type_temp" = "type"::text::"EmailTemplateType";

-- 3. Drop the old 'type' column
ALTER TABLE "EmailTemplate" DROP COLUMN "type";

-- 4. Rename the temporary column to 'type'
ALTER TABLE "EmailTemplate" RENAME COLUMN "type_temp" TO "type";

-- 5. Set the new 'type' column to be NOT NULL
ALTER TABLE "EmailTemplate" ALTER COLUMN "type" SET NOT NULL;


-- AlterTable "MarketplaceItem" - Manual data migration
-- 1. Add a temporary column with the new enum type
ALTER TABLE "MarketplaceItem" ADD COLUMN "status_temp" "MarketplaceItemStatus";

-- 2. Update the temporary column by casting the old string values.
-- We map the old 'AVAILABLE' status to 'APPROVED' and default any other non-matching values to 'PENDING'.
UPDATE "MarketplaceItem" SET "status_temp" = CASE
    WHEN "status" = 'AVAILABLE' THEN 'APPROVED'::"MarketplaceItemStatus"
    WHEN "status" = 'APPROVED' THEN 'APPROVED'::"MarketplaceItemStatus"
    WHEN "status" = 'REJECTED' THEN 'REJECTED'::"MarketplaceItemStatus"
    WHEN "status" = 'SOLD' THEN 'SOLD'::"MarketplaceItemStatus"
    ELSE 'PENDING'::"MarketplaceItemStatus"
END;

-- 3. Drop the old 'status' column
ALTER TABLE "MarketplaceItem" DROP COLUMN "status";

-- 4. Rename the temporary column to 'status'
ALTER TABLE "MarketplaceItem" RENAME COLUMN "status_temp" TO "status";

-- 5. Set the new 'status' column to have a default and be NOT NULL
ALTER TABLE "MarketplaceItem" ALTER COLUMN "status" SET NOT NULL;
ALTER TABLE "MarketplaceItem" ALTER COLUMN "status" SET DEFAULT 'PENDING';


-- CreateIndex
CREATE UNIQUE INDEX "EmailTemplate_type_key" ON "EmailTemplate"("type");
