-- Migration: 005_notifications.sql
-- Create notifications table

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL DEFAULT 'org-001',
  "userId" TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'MEMBER_LOGIN',
  read BOOLEAN NOT NULL DEFAULT false,
  link TEXT,
  metadata JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS notifications_userId_idx ON notifications("userId");
CREATE INDEX IF NOT EXISTS notifications_read_idx ON notifications(read);
CREATE INDEX IF NOT EXISTS notifications_createdAt_idx ON notifications("createdAt");
