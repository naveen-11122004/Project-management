-- AlterTable: add piId on work_items so unassigned tasks/epics/subtasks/bugs carry PI history across rollovers
ALTER TABLE "work_items" ADD COLUMN IF NOT EXISTS "piId" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "work_items_piId_idx" ON "work_items"("piId");

-- Backfill existing work items from their sprint's PI first, then their project's current PI
UPDATE "work_items" wi
SET "piId" = s."piId"
FROM "sprints" s
WHERE wi."sprintId" = s."id" AND wi."piId" IS NULL;

UPDATE "work_items" wi
SET "piId" = p."piId"
FROM "projects" p
WHERE wi."projectId" = p."id" AND wi."piId" IS NULL AND p."piId" IS NOT NULL;
