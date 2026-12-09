-- Migration: 002_add_notes_to_users.sql
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "notes" TEXT;
