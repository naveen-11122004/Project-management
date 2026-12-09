-- AlterTable: Add story, task, epic specific fields and tracking fields to work_items
ALTER TABLE "work_items" 
  ADD COLUMN IF NOT EXISTS "key" TEXT,
  ADD COLUMN IF NOT EXISTS "ownerId" TEXT,
  ADD COLUMN IF NOT EXISTS "targetStartDate" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "targetEndDate" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "estimatedHours" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "loggedHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "acceptanceCriteria" TEXT,
  ADD COLUMN IF NOT EXISTS "taskType" TEXT,
  ADD COLUMN IF NOT EXISTS "component" TEXT,
  ADD COLUMN IF NOT EXISTS "attachments" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "isDeleted" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "work_items_key_idx" ON "work_items"("key");
CREATE INDEX IF NOT EXISTS "work_items_isDeleted_idx" ON "work_items"("isDeleted");
