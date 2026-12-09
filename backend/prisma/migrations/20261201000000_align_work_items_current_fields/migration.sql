-- AlterTable: Remove legacy form columns and add finalized work item fields
ALTER TABLE "work_items"
  DROP COLUMN IF EXISTS "taskType",
  DROP COLUMN IF EXISTS "category",
  DROP COLUMN IF EXISTS "projectCategory",
  DROP COLUMN IF EXISTS "blockedBy",
  DROP COLUMN IF EXISTS "plugins",
  DROP COLUMN IF EXISTS "dataQuality",
  ADD COLUMN IF NOT EXISTS "acChecklist" JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS "resolution" TEXT,
  ADD COLUMN IF NOT EXISTS "stepsToReproduce" TEXT,
  ADD COLUMN IF NOT EXISTS "expectedResult" TEXT,
  ADD COLUMN IF NOT EXISTS "actualResult" TEXT;
