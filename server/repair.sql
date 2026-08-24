
BEGIN;

-- Alter the ModerationAppeal table to use the existing ENUM.
ALTER TABLE "ModerationAppeal"
ALTER COLUMN "status" TYPE "ModerationAppealStatus"
USING "status"::"text"::"ModerationAppealStatus";

-- Add the new feature columns to the CollabProposal table.
ALTER TABLE "CollabProposal"
ADD COLUMN IF NOT EXISTS "eventDate" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "venue" TEXT;

-- Step 1: Drop the old text-based default value from the isUrgent column.
ALTER TABLE "CollabProposal"
    ALTER COLUMN "isUrgent" DROP DEFAULT;

-- Step 2: Convert the column to BOOLEAN, transforming existing string values to boolean.
ALTER TABLE "CollabProposal"
    ALTER COLUMN "isUrgent" TYPE BOOLEAN
    USING CASE WHEN "isUrgent" = 'true' THEN TRUE ELSE FALSE END;

-- Step 3: Now that the column is a BOOLEAN, set the new boolean default value.
ALTER TABLE "CollabProposal"
    ALTER COLUMN "isUrgent" SET DEFAULT false;

COMMIT;
