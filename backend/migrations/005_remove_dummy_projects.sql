-- ============================================================
-- Migration: 005_remove_dummy_projects.sql
-- Description: Clean up all static/dummy mock projects from PostgreSQL
-- Preserves only real projects: 'finance management' (proj-005)
-- Date: 2026-11-26
-- ============================================================

-- 1. Remove memberships and work items for dummy projects
DELETE FROM "project_memberships" 
WHERE "projectId" IN ('proj-001', 'proj-002', 'proj-003', 'proj-004');

DELETE FROM "work_items" 
WHERE "projectId" IN ('proj-001', 'proj-002', 'proj-003', 'proj-004');

-- 2. Delete dummy projects from projects table
DELETE FROM "projects" 
WHERE "id" IN ('proj-001', 'proj-002', 'proj-003', 'proj-004')
   OR "name" IN ('E-Commerce Platform', 'Mobile Banking App', 'Healthcare Patient Portal', 'Supply Chain Optimization');

-- 3. Verification query - only 'finance management' should remain
SELECT "id", "name", "key", "status", "startDate", "targetDate", "createdAt"
FROM "projects";
