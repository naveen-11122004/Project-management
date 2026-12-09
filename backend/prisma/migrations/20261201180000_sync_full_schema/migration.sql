-- Idempotent full-schema sync migration so fresh deployments via `prisma migrate deploy`
-- create all tables, enums, columns, indexes, and foreign keys matching prisma/schema.prisma,
-- while existing databases apply cleanly without errors or data loss.

-- 1. Enums
DO $$ BEGIN
    CREATE TYPE "AccessRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "TeamStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "TeamMemberRole" AS ENUM ('PROJECT_MANAGER', 'ASSISTANT_PROJECT_MANAGER', 'TEAM_LEADER', 'MEMBER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "ProjectMemberRole" AS ENUM ('PROJECT_MANAGER', 'ASSISTANT_PROJECT_MANAGER', 'CONTRIBUTOR', 'VIEWER', 'MEMBER', 'DESIGNER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TYPE "ProjectMemberRole" ADD VALUE IF NOT EXISTS 'DESIGNER';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Missing columns on existing core tables (`projects`, `work_items`)
ALTER TABLE "projects"
    ADD COLUMN IF NOT EXISTS "assistantPmId" TEXT,
    ADD COLUMN IF NOT EXISTS "fieldConfig" JSONB;

ALTER TABLE "projects"
    ALTER COLUMN "organizationId" SET DEFAULT 'org-001';

ALTER TABLE "work_items"
    ADD COLUMN IF NOT EXISTS "descriptionHtml" TEXT,
    ADD COLUMN IF NOT EXISTS "components" TEXT[] DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN IF NOT EXISTS "severity" TEXT,
    ADD COLUMN IF NOT EXISTS "environment" TEXT,
    ADD COLUMN IF NOT EXISTS "reproducible" TEXT,
    ADD COLUMN IF NOT EXISTS "rootCause" TEXT,
    ADD COLUMN IF NOT EXISTS "functionalityIssue" TEXT,
    ADD COLUMN IF NOT EXISTS "customCards" JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS "comments" JSONB DEFAULT '[]'::jsonb;

-- 3. Missing tables from prisma/schema.prisma
CREATE TABLE IF NOT EXISTS "teams" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL DEFAULT 'org-001',
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "color" TEXT NOT NULL DEFAULT '#2563eb',
    "status" "TeamStatus" NOT NULL DEFAULT 'ACTIVE',
    "teamLeaderId" TEXT,
    "projectManagerId" TEXT,
    "assistantPmId" TEXT,
    "memberIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "team_memberships" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "TeamMemberRole" NOT NULL DEFAULT 'MEMBER',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "team_memberships_pkey" PRIMARY KEY ("id")
);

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

CREATE TABLE IF NOT EXISTS "project_memberships" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "ProjectMemberRole" NOT NULL DEFAULT 'MEMBER',
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_memberships_pkey" PRIMARY KEY ("id")
);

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
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "creationRequestId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sprints_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "access_requests" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "moduleKey" TEXT NOT NULL,
    "reason" TEXT,
    "status" "AccessRequestStatus" NOT NULL DEFAULT 'PENDING',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewedBy" TEXT,
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "access_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "user_module_access" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "moduleKey" TEXT NOT NULL,
    "grantedBy" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_module_access_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "notifications" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL DEFAULT 'org-001',
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'MEMBER_LOGIN',
    "read" BOOLEAN NOT NULL DEFAULT false,
    "link" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- 4. Indexes & Unique Constraints
CREATE INDEX IF NOT EXISTS "teams_organizationId_idx" ON "teams"("organizationId");
CREATE INDEX IF NOT EXISTS "teams_status_idx" ON "teams"("status");

CREATE INDEX IF NOT EXISTS "team_memberships_teamId_idx" ON "team_memberships"("teamId");
CREATE INDEX IF NOT EXISTS "team_memberships_userId_idx" ON "team_memberships"("userId");
CREATE UNIQUE INDEX IF NOT EXISTS "team_memberships_teamId_userId_key" ON "team_memberships"("teamId", "userId");

CREATE INDEX IF NOT EXISTS "workflows_projectId_idx" ON "workflows"("projectId");

CREATE INDEX IF NOT EXISTS "project_memberships_projectId_idx" ON "project_memberships"("projectId");
CREATE INDEX IF NOT EXISTS "project_memberships_userId_idx" ON "project_memberships"("userId");
CREATE UNIQUE INDEX IF NOT EXISTS "project_memberships_projectId_userId_key" ON "project_memberships"("projectId", "userId");

CREATE INDEX IF NOT EXISTS "program_increments_projectId_idx" ON "program_increments"("projectId");
CREATE UNIQUE INDEX IF NOT EXISTS "program_increments_projectId_number_key" ON "program_increments"("projectId", "number");

CREATE INDEX IF NOT EXISTS "sprints_projectId_idx" ON "sprints"("projectId");
CREATE INDEX IF NOT EXISTS "sprints_piId_idx" ON "sprints"("piId");
CREATE INDEX IF NOT EXISTS "sprints_status_idx" ON "sprints"("status");

CREATE INDEX IF NOT EXISTS "work_items_sprintId_idx" ON "work_items"("sprintId");

CREATE INDEX IF NOT EXISTS "access_requests_userId_idx" ON "access_requests"("userId");
CREATE INDEX IF NOT EXISTS "access_requests_status_idx" ON "access_requests"("status");
CREATE INDEX IF NOT EXISTS "access_requests_moduleKey_idx" ON "access_requests"("moduleKey");

CREATE INDEX IF NOT EXISTS "user_module_access_userId_idx" ON "user_module_access"("userId");
CREATE UNIQUE INDEX IF NOT EXISTS "user_module_access_userId_moduleKey_key" ON "user_module_access"("userId", "moduleKey");

CREATE INDEX IF NOT EXISTS "notifications_userId_idx" ON "notifications"("userId");
CREATE INDEX IF NOT EXISTS "notifications_read_idx" ON "notifications"("read");
CREATE INDEX IF NOT EXISTS "notifications_createdAt_idx" ON "notifications"("createdAt");

-- 5. Foreign Keys
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'team_memberships_teamId_fkey') THEN
        ALTER TABLE "team_memberships"
        ADD CONSTRAINT "team_memberships_teamId_fkey"
        FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'workflows_projectId_fkey') THEN
        ALTER TABLE "workflows"
        ADD CONSTRAINT "workflows_projectId_fkey"
        FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'project_memberships_projectId_fkey') THEN
        ALTER TABLE "project_memberships"
        ADD CONSTRAINT "project_memberships_projectId_fkey"
        FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'program_increments_projectId_fkey') THEN
        ALTER TABLE "program_increments"
        ADD CONSTRAINT "program_increments_projectId_fkey"
        FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sprints_projectId_fkey') THEN
        ALTER TABLE "sprints"
        ADD CONSTRAINT "sprints_projectId_fkey"
        FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sprints_piId_fkey') THEN
        ALTER TABLE "sprints"
        ADD CONSTRAINT "sprints_piId_fkey"
        FOREIGN KEY ("piId") REFERENCES "program_increments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'access_requests_userId_fkey') THEN
        ALTER TABLE "access_requests"
        ADD CONSTRAINT "access_requests_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_module_access_userId_fkey') THEN
        ALTER TABLE "user_module_access"
        ADD CONSTRAINT "user_module_access_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
