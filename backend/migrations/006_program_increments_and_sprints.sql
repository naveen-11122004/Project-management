-- Migration: 006_program_increments_and_sprints.sql
-- Description: Create tables and indexes for Program Increments (PI) and Iterations (Sprints)
-- Date: 2026-11-26

-- 1. Create program_increments table
CREATE TABLE IF NOT EXISTS "program_increments" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT DEFAULT '',
    "goal" TEXT DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "iterationDurationDays" INTEGER,
    "creationRequestId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "program_increments_pkey" PRIMARY KEY ("id")
);

-- 2. Create sprints (iterations) table
CREATE TABLE IF NOT EXISTS "sprints" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "piId" TEXT NOT NULL,
    "iterationNumber" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "goal" TEXT DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "taskIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "teamLeaderId" TEXT,
    "memberIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isArchived" BOOLEAN NOT NULL DEFAULT FALSE,
    "creationRequestId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sprints_pkey" PRIMARY KEY ("id")
);

-- 3. Constraints & Foreign Keys for program_increments
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'program_increments_projectId_fkey'
    ) THEN
        ALTER TABLE "program_increments"
        ADD CONSTRAINT "program_increments_projectId_fkey"
        FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON UPDATE CASCADE ON DELETE CASCADE;
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "program_increments_projectId_number_key"
ON "program_increments"("projectId", "number");

CREATE INDEX IF NOT EXISTS "program_increments_projectId_idx"
ON "program_increments"("projectId");

-- 4. Constraints & Foreign Keys for sprints
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'sprints_projectId_fkey'
    ) THEN
        ALTER TABLE "sprints"
        ADD CONSTRAINT "sprints_projectId_fkey"
        FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON UPDATE CASCADE ON DELETE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'sprints_piId_fkey'
    ) THEN
        ALTER TABLE "sprints"
        ADD CONSTRAINT "sprints_piId_fkey"
        FOREIGN KEY ("piId") REFERENCES "program_increments"("id") ON UPDATE CASCADE ON DELETE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "sprints_projectId_idx"
ON "sprints"("projectId");

CREATE INDEX IF NOT EXISTS "sprints_piId_idx"
ON "sprints"("piId");

CREATE INDEX IF NOT EXISTS "sprints_status_idx"
ON "sprints"("status");

-- 5. Index sprintId on work_items
CREATE INDEX IF NOT EXISTS "work_items_sprintId_idx"
ON "work_items"("sprintId");
