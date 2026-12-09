-- Migration: 003_projects_and_teams.sql
-- Create and update schema for Teams and Projects, and seed initial records

-- CreateEnum TeamStatus
DO $$ BEGIN
    CREATE TYPE "TeamStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'ARCHIVED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateEnum TeamMemberRole
DO $$ BEGIN
    CREATE TYPE "TeamMemberRole" AS ENUM ('PROJECT_MANAGER', 'ASSISTANT_PROJECT_MANAGER', 'TEAM_LEADER', 'MEMBER');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateEnum ProjectMemberRole
DO $$ BEGIN
    CREATE TYPE "ProjectMemberRole" AS ENUM ('PROJECT_MANAGER', 'ASSISTANT_PROJECT_MANAGER', 'CONTRIBUTOR', 'VIEWER', 'MEMBER');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateTable teams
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

-- Ensure columns exist if table was already created
ALTER TABLE "teams" ADD COLUMN IF NOT EXISTS "teamLeaderId" TEXT;
ALTER TABLE "teams" ADD COLUMN IF NOT EXISTS "memberIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable team_memberships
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

-- CreateTable projects
CREATE TABLE IF NOT EXISTS "projects" (
    "id" TEXT NOT NULL,
    "key" TEXT,
    "category" TEXT,
    "organizationId" TEXT NOT NULL DEFAULT 'org-001',
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "type" TEXT NOT NULL,
    "status" "ProjectStatus" NOT NULL DEFAULT 'PLANNING',
    "startDate" TIMESTAMP(3) NOT NULL,
    "targetDate" TIMESTAMP(3) NOT NULL,
    "projectManagerId" TEXT NOT NULL,
    "assistantPmId" TEXT,
    "workflowId" TEXT,
    "currentStageId" TEXT,
    "teamIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "progress" INTEGER NOT NULL DEFAULT 0,
    "createdByAdminId" TEXT NOT NULL,
    "fieldConfig" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- Ensure columns exist if table was already created
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "fieldConfig" JSONB;

-- CreateTable project_memberships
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

-- Indexes
CREATE INDEX IF NOT EXISTS "teams_organizationId_idx" ON "teams"("organizationId");
CREATE INDEX IF NOT EXISTS "teams_status_idx" ON "teams"("status");
CREATE INDEX IF NOT EXISTS "team_memberships_teamId_idx" ON "team_memberships"("teamId");
CREATE INDEX IF NOT EXISTS "team_memberships_userId_idx" ON "team_memberships"("userId");
CREATE INDEX IF NOT EXISTS "projects_organizationId_idx" ON "projects"("organizationId");
CREATE INDEX IF NOT EXISTS "projects_status_idx" ON "projects"("status");
CREATE INDEX IF NOT EXISTS "projects_projectManagerId_idx" ON "projects"("projectManagerId");
CREATE INDEX IF NOT EXISTS "project_memberships_projectId_idx" ON "project_memberships"("projectId");
CREATE INDEX IF NOT EXISTS "project_memberships_userId_idx" ON "project_memberships"("userId");

-- Seed Initial Teams
INSERT INTO "teams" ("id", "organizationId", "name", "description", "color", "status", "teamLeaderId", "memberIds", "createdAt", "updatedAt")
VALUES
  ('team-dev', 'org-001', 'Development Team', 'Core software development team responsible for building product features', '#2563eb', 'ACTIVE', 'u-tl-01', ARRAY['u-m-01', 'u-m-02', 'u-m-03', 'u-m-04', 'u-m-05', 'u-m-15'], NOW(), NOW()),
  ('team-qa', 'org-001', 'QA & Testing Team', 'Quality assurance and testing team responsible for product quality', '#059669', 'ACTIVE', 'u-tl-02', ARRAY['u-m-06', 'u-m-07', 'u-m-08'], NOW(), NOW()),
  ('team-design', 'org-001', 'UI/UX Design Team', 'Design team responsible for user experience, design systems, and visual identity', '#7c3aed', 'ACTIVE', 'u-tl-03', ARRAY['u-m-09', 'u-m-10'], NOW(), NOW()),
  ('team-devops', 'org-001', 'DevOps & Cloud Infrastructure', 'Infrastructure, CI/CD pipelines, and cloud platform operations team', '#d97706', 'ACTIVE', 'u-tl-04', ARRAY['u-m-11', 'u-m-12'], NOW(), NOW()),
  ('team-product', 'org-001', 'Product Management Team', 'Product strategy, roadmap execution, and cross-functional coordination', '#0284c7', 'ACTIVE', 'u-pm-01', ARRAY['u-m-13', 'u-m-14'], NOW(), NOW())
ON CONFLICT ("id") DO UPDATE SET
  "name" = EXCLUDED."name",
  "description" = EXCLUDED."description",
  "color" = EXCLUDED."color",
  "status" = EXCLUDED."status",
  "teamLeaderId" = EXCLUDED."teamLeaderId",
  "memberIds" = EXCLUDED."memberIds",
  "updatedAt" = NOW();

-- Seed Initial Projects
INSERT INTO "projects" (
  "id", "key", "category", "organizationId", "name", "description", "type", "status",
  "startDate", "targetDate", "projectManagerId", "workflowId", "currentStageId",
  "teamIds", "progress", "createdByAdminId", "createdAt", "updatedAt"
)
VALUES
  (
    'proj-001',
    'ECOMM4.0',
    'Software Development',
    'org-001',
    'E-Commerce Platform',
    'Full-featured e-commerce platform with product catalog, cart, payments, and order management for retail division.',
    'Web Application',
    'ACTIVE',
    '2024-07-01'::TIMESTAMP,
    '2024-12-31'::TIMESTAMP,
    'u-pm-01',
    'wf-001',
    'stage-dev',
    ARRAY['team-dev', 'team-qa', 'team-design', 'team-devops', 'team-product'],
    0,
    'u-admin-01',
    NOW(),
    NOW()
  ),
  (
    'proj-002',
    'MOB-BANK',
    'FinTech',
    'org-001',
    'Mobile Banking App',
    'Next-generation mobile banking solution with instant payments, cards, and biometric authentication.',
    'Mobile Application',
    'ACTIVE',
    '2024-08-15'::TIMESTAMP,
    '2025-02-28'::TIMESTAMP,
    'u-pm-02',
    'wf-002',
    'stage-dev',
    ARRAY['team-dev', 'team-qa', 'team-design'],
    0,
    'u-admin-01',
    NOW(),
    NOW()
  ),
  (
    'proj-003',
    'HLTH-PORT',
    'Healthcare',
    'org-001',
    'Healthcare Patient Portal',
    'Secure HIPAA-compliant healthcare patient portal for appointment booking, telemetry, and records.',
    'Web Application',
    'PLANNING',
    '2024-11-01'::TIMESTAMP,
    '2025-05-30'::TIMESTAMP,
    'u-pm-01',
    'wf-001',
    'stage-plan',
    ARRAY['team-dev', 'team-design'],
    0,
    'u-admin-01',
    NOW(),
    NOW()
  ),
  (
    'proj-004',
    'SUP-CHAIN',
    'Logistics',
    'org-001',
    'Supply Chain Optimization',
    'Real-time logistics analytics and inventory tracking system across distribution hubs.',
    'Enterprise Software',
    'ON_HOLD',
    '2024-06-01'::TIMESTAMP,
    '2024-12-15'::TIMESTAMP,
    'u-pm-02',
    'wf-003',
    'stage-eval',
    ARRAY['team-devops', 'team-qa'],
    0,
    'u-admin-01',
    NOW(),
    NOW()
  )
ON CONFLICT ("id") DO UPDATE SET
  "key" = EXCLUDED."key",
  "category" = EXCLUDED."category",
  "name" = EXCLUDED."name",
  "description" = EXCLUDED."description",
  "type" = EXCLUDED."type",
  "status" = EXCLUDED."status",
  "startDate" = EXCLUDED."startDate",
  "targetDate" = EXCLUDED."targetDate",
  "projectManagerId" = EXCLUDED."projectManagerId",
  "workflowId" = EXCLUDED."workflowId",
  "currentStageId" = EXCLUDED."currentStageId",
  "teamIds" = EXCLUDED."teamIds",
  "progress" = EXCLUDED."progress",
  "updatedAt" = NOW();
