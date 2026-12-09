-- Migration: 007_workflows_and_work_items_sync.sql
-- Description: Ensure workflows table and all work_items / projects columns & indexes exist on startup migrations
-- Date: 2026-12-01

-- 1. Create workflows table if missing (used by both Project Workflow Builder & Iteration Default Workflow `wf-iter-*`)
CREATE TABLE IF NOT EXISTS "workflows" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT DEFAULT '',
    "stages" JSONB NOT NULL DEFAULT '[]',
    "transitions" JSONB NOT NULL DEFAULT '[]',
    "nodePositions" JSONB NOT NULL DEFAULT '{}',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workflows_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "workflows_projectId_idx" ON "workflows"("projectId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'workflows_projectId_fkey') THEN
        ALTER TABLE "workflows"
        ADD CONSTRAINT "workflows_projectId_fkey"
        FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- 2. Ensure projects columns exist
ALTER TABLE "projects"
    ADD COLUMN IF NOT EXISTS "assistantPmId" TEXT,
    ADD COLUMN IF NOT EXISTS "fieldConfig" JSONB;

-- 3. Ensure all work_items columns & indexes match prisma/schema.prisma
ALTER TABLE "work_items"
    ADD COLUMN IF NOT EXISTS "key" TEXT,
    ADD COLUMN IF NOT EXISTS "descriptionHtml" TEXT,
    ADD COLUMN IF NOT EXISTS "ownerId" TEXT,
    ADD COLUMN IF NOT EXISTS "targetStartDate" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "targetEndDate" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "estimatedHours" DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS "loggedHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "acceptanceCriteria" TEXT,
    ADD COLUMN IF NOT EXISTS "acChecklist" JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS "resolution" TEXT,
    ADD COLUMN IF NOT EXISTS "component" TEXT,
    ADD COLUMN IF NOT EXISTS "components" TEXT[] DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN IF NOT EXISTS "severity" TEXT,
    ADD COLUMN IF NOT EXISTS "environment" TEXT,
    ADD COLUMN IF NOT EXISTS "reproducible" TEXT,
    ADD COLUMN IF NOT EXISTS "rootCause" TEXT,
    ADD COLUMN IF NOT EXISTS "functionalityIssue" TEXT,
    ADD COLUMN IF NOT EXISTS "stepsToReproduce" TEXT,
    ADD COLUMN IF NOT EXISTS "expectedResult" TEXT,
    ADD COLUMN IF NOT EXISTS "actualResult" TEXT,
    ADD COLUMN IF NOT EXISTS "customCards" JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS "comments" JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS "attachments" TEXT[] DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN IF NOT EXISTS "isDeleted" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "work_items_key_idx" ON "work_items"("key");
CREATE INDEX IF NOT EXISTS "work_items_sprintId_idx" ON "work_items"("sprintId");
CREATE INDEX IF NOT EXISTS "work_items_isDeleted_idx" ON "work_items"("isDeleted");
