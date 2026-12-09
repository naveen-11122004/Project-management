-- Org-level Program Increments (2M / 3M / 6M / custom) holding multiple Projects + Project PI Rollover History

ALTER TABLE "program_increments"
    ADD COLUMN IF NOT EXISTS "organizationId" TEXT NOT NULL DEFAULT 'org-001',
    ADD COLUMN IF NOT EXISTS "durationMonths" INTEGER,
    ALTER COLUMN "projectId" DROP NOT NULL;

DROP INDEX IF EXISTS "program_increments_projectId_number_key";
CREATE INDEX IF NOT EXISTS "program_increments_organizationId_number_idx" ON "program_increments"("organizationId", "number");

ALTER TABLE "projects"
    ADD COLUMN IF NOT EXISTS "piId" TEXT;

CREATE INDEX IF NOT EXISTS "projects_piId_idx" ON "projects"("piId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'projects_piId_fkey'
  ) THEN
    ALTER TABLE "projects"
      ADD CONSTRAINT "projects_piId_fkey"
      FOREIGN KEY ("piId") REFERENCES "program_increments"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "project_pi_allocations" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "piId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "transferredFromPiId" TEXT,
    "transferredToPiId" TEXT,
    "transferredAt" TIMESTAMP(3),
    "transferredById" TEXT,
    "notes" TEXT DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_pi_allocations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "project_pi_allocations_projectId_piId_key" ON "project_pi_allocations"("projectId", "piId");
CREATE INDEX IF NOT EXISTS "project_pi_allocations_piId_idx" ON "project_pi_allocations"("piId");
CREATE INDEX IF NOT EXISTS "project_pi_allocations_projectId_idx" ON "project_pi_allocations"("projectId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'project_pi_allocations_projectId_fkey'
  ) THEN
    ALTER TABLE "project_pi_allocations"
      ADD CONSTRAINT "project_pi_allocations_projectId_fkey"
      FOREIGN KEY ("projectId") REFERENCES "projects"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'project_pi_allocations_piId_fkey'
  ) THEN
    ALTER TABLE "project_pi_allocations"
      ADD CONSTRAINT "project_pi_allocations_piId_fkey"
      FOREIGN KEY ("piId") REFERENCES "program_increments"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Backfill existing project-linked PIs so current projects appear under their PI immediately
UPDATE "projects" p
SET "piId" = pi."id"
FROM "program_increments" pi
WHERE pi."projectId" = p."id" AND p."piId" IS NULL;

INSERT INTO "project_pi_allocations" ("id", "projectId", "piId", "status", "createdAt", "updatedAt")
SELECT
  'alloc-' || p."id" || '-' || p."piId",
  p."id",
  p."piId",
  'ACTIVE',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "projects" p
WHERE p."piId" IS NOT NULL
ON CONFLICT ("projectId", "piId") DO NOTHING;
