-- Migration: 005_project_memberships_and_finance_project.sql
-- Description: Ensure project_memberships table, constraints, indexes, and seed Finance Management project with Sethu as Designer
-- Date: 2026-11-26

-- 1. Ensure project_memberships table exists
CREATE TABLE IF NOT EXISTS "project_memberships" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'MEMBER',
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_memberships_pkey" PRIMARY KEY ("id")
);

-- 2. Foreign Keys & Constraints
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'project_memberships_projectId_fkey'
    ) THEN
        ALTER TABLE "project_memberships"
        ADD CONSTRAINT "project_memberships_projectId_fkey"
        FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON UPDATE CASCADE ON DELETE CASCADE;
    END IF;
END $$;

-- 3. Unique and Performance Indexes
CREATE UNIQUE INDEX IF NOT EXISTS "project_memberships_projectId_userId_key" 
ON "project_memberships"("projectId", "userId");

CREATE INDEX IF NOT EXISTS "project_memberships_projectId_idx" 
ON "project_memberships"("projectId");

CREATE INDEX IF NOT EXISTS "project_memberships_userId_idx" 
ON "project_memberships"("userId");

-- 4. Ensure projects table columns and defaults
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "fieldConfig" JSONB;
ALTER TABLE "projects" ALTER COLUMN "progress" SET DEFAULT 0;

-- 5. Seed / Persist 'finance management' project (proj-005)
INSERT INTO "projects" (
    "id",
    "key",
    "category",
    "organizationId",
    "name",
    "description",
    "type",
    "status",
    "startDate",
    "targetDate",
    "projectManagerId",
    "assistantPmId",
    "workflowId",
    "currentStageId",
    "teamIds",
    "progress",
    "createdByAdminId",
    "fieldConfig",
    "createdAt",
    "updatedAt"
)
VALUES (
    'proj-005',
    'FM',
    'Software Development',
    'org-001',
    'finance management',
    '',
    'Web Application',
    'ACTIVE',
    '2026-11-24 00:00:00'::TIMESTAMP,
    '2026-12-02 00:00:00'::TIMESTAMP,
    '3dd47528-bb88-4afa-b714-6c78d1b628a4', -- Hariharan (Project Manager)
    NULL,
    NULL,
    NULL,
    ARRAY[]::TEXT[],
    0,
    '008d00f4-47a3-4da1-81bf-85aed23ff993',
    '{"standardFields": {}}'::JSONB,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
)
ON CONFLICT ("id") DO UPDATE SET
    "key" = EXCLUDED."key",
    "name" = EXCLUDED."name",
    "category" = EXCLUDED."category",
    "type" = EXCLUDED."type",
    "status" = EXCLUDED."status",
    "projectManagerId" = EXCLUDED."projectManagerId",
    "progress" = EXCLUDED."progress",
    "updatedAt" = CURRENT_TIMESTAMP;

-- 6. Seed / Persist Sethu as DESIGNER in finance management project
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM "users" WHERE "id" = '43dd3de1-df24-4298-9a7a-12859a2fadef') THEN
        INSERT INTO "project_memberships" (
            "id",
            "projectId",
            "userId",
            "role",
            "assignedAt",
            "createdAt",
            "updatedAt"
        )
        VALUES (
            '599d6ea9-f558-4ae0-a14e-8368dd4dcd55',
            'proj-005',
            '43dd3de1-df24-4298-9a7a-12859a2fadef', -- Sethu
            'DESIGNER',
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
        )
        ON CONFLICT ("projectId", "userId") DO UPDATE SET
            "role" = EXCLUDED."role",
            "updatedAt" = CURRENT_TIMESTAMP;
    END IF;
END $$;
