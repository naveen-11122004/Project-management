-- Phase 1 migration: persist work item transitions, custom field values, dependency links, and custom field definitions in PostgreSQL

-- 1. Columns on work_items
ALTER TABLE "work_items"
    ADD COLUMN IF NOT EXISTS "customFieldValues" JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS "statusTransitions" JSONB DEFAULT '[]'::jsonb;

-- 2. Work item links / dependencies table
CREATE TABLE IF NOT EXISTS "work_item_links" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "dependsOnTaskId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'BLOCKS',
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "work_item_links_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "work_item_links_taskId_idx" ON "work_item_links"("taskId");
CREATE INDEX IF NOT EXISTS "work_item_links_dependsOnTaskId_idx" ON "work_item_links"("dependsOnTaskId");
CREATE UNIQUE INDEX IF NOT EXISTS "work_item_links_taskId_dependsOnTaskId_type_key" ON "work_item_links"("taskId", "dependsOnTaskId", "type");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'work_item_links_taskId_fkey') THEN
        ALTER TABLE "work_item_links"
        ADD CONSTRAINT "work_item_links_taskId_fkey"
        FOREIGN KEY ("taskId") REFERENCES "work_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'work_item_links_dependsOnTaskId_fkey') THEN
        ALTER TABLE "work_item_links"
        ADD CONSTRAINT "work_item_links_dependsOnTaskId_fkey"
        FOREIGN KEY ("dependsOnTaskId") REFERENCES "work_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- 3. Custom field definitions table
CREATE TABLE IF NOT EXISTS "custom_field_definitions" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'TEXT',
    "options" JSONB DEFAULT '[]'::jsonb,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "applicableIssueTypes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "custom_field_definitions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "custom_field_definitions_projectId_idx" ON "custom_field_definitions"("projectId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'custom_field_definitions_projectId_fkey') THEN
        ALTER TABLE "custom_field_definitions"
        ADD CONSTRAINT "custom_field_definitions_projectId_fkey"
        FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
