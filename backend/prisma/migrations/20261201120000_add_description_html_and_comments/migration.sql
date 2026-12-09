ALTER TABLE "work_items"
  ADD COLUMN IF NOT EXISTS "descriptionHtml" TEXT,
  ADD COLUMN IF NOT EXISTS "comments" JSONB DEFAULT '[]'::jsonb;
