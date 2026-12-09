-- Phase 2 full database persistence migration:
-- organizations (org profile, storage limits, admin settings & audit log),
-- todos, user_preferences, file_records, releases, automation_rules, saved_filters, retrospective_items

CREATE TABLE IF NOT EXISTS "organizations" (
    "id" TEXT NOT NULL DEFAULT 'org-001',
    "name" TEXT NOT NULL DEFAULT 'Invictus Tec',
    "slug" TEXT NOT NULL DEFAULT 'invictus-tec',
    "storageUsedBytes" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "storageLimitBytes" DOUBLE PRECISION NOT NULL DEFAULT 10737418240,
    "storagePlan" TEXT NOT NULL DEFAULT 'STARTER',
    "maxFileSizeLimitBytes" DOUBLE PRECISION NOT NULL DEFAULT 26214400,
    "perUserStorageLimitBytes" DOUBLE PRECISION NOT NULL DEFAULT 2147483648,
    "adminSettings" JSONB DEFAULT '{}'::jsonb,
    "auditLog" JSONB DEFAULT '[]'::jsonb,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "todos" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "taskId" TEXT,
    "projectId" TEXT,
    "title" TEXT NOT NULL,
    "notes" TEXT DEFAULT '',
    "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
    "source" TEXT NOT NULL DEFAULT 'PERSONAL',
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "dueDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "todos_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "todos_userId_idx" ON "todos"("userId");
CREATE INDEX IF NOT EXISTS "todos_taskId_idx" ON "todos"("taskId");

CREATE TABLE IF NOT EXISTS "user_preferences" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "user_preferences_userId_key_key" ON "user_preferences"("userId", "key");
CREATE INDEX IF NOT EXISTS "user_preferences_userId_idx" ON "user_preferences"("userId");

CREATE TABLE IF NOT EXISTS "file_records" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL DEFAULT 'org-001',
    "projectId" TEXT,
    "taskId" TEXT,
    "bugId" TEXT,
    "uploadedById" TEXT,
    "fileName" TEXT NOT NULL,
    "originalFileName" TEXT,
    "fileUrl" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL DEFAULT 0,
    "mimeType" TEXT NOT NULL DEFAULT 'application/octet-stream',
    "checksum" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "versionGroupId" TEXT,
    "isLatestVersion" BOOLEAN NOT NULL DEFAULT true,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "deletedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "file_records_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "file_records_projectId_idx" ON "file_records"("projectId");
CREATE INDEX IF NOT EXISTS "file_records_taskId_idx" ON "file_records"("taskId");
CREATE INDEX IF NOT EXISTS "file_records_bugId_idx" ON "file_records"("bugId");
CREATE INDEX IF NOT EXISTS "file_records_isDeleted_idx" ON "file_records"("isDeleted");

CREATE TABLE IF NOT EXISTS "releases" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT,
    "description" TEXT DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "releaseDate" TIMESTAMP(3),
    "progress" INTEGER NOT NULL DEFAULT 0,
    "taskIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "releases_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "releases_projectId_idx" ON "releases"("projectId");

CREATE TABLE IF NOT EXISTS "automation_rules" (
    "id" TEXT NOT NULL,
    "projectId" TEXT,
    "name" TEXT NOT NULL,
    "trigger" TEXT NOT NULL,
    "condition" JSONB,
    "action" JSONB,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "automation_rules_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "automation_rules_projectId_idx" ON "automation_rules"("projectId");

CREATE TABLE IF NOT EXISTS "saved_filters" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "saved_filters_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "saved_filters_userId_idx" ON "saved_filters"("userId");

CREATE TABLE IF NOT EXISTS "retrospective_items" (
    "id" TEXT NOT NULL,
    "sprintId" TEXT NOT NULL,
    "projectId" TEXT,
    "category" TEXT NOT NULL DEFAULT 'WENT_WELL',
    "content" TEXT NOT NULL,
    "authorId" TEXT,
    "votes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" TEXT DEFAULT 'OPEN',
    "assigneeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "retrospective_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "retrospective_items_sprintId_idx" ON "retrospective_items"("sprintId");
