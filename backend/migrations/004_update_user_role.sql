-- Migration: 004_update_user_role.sql
-- Description: Update user role and permissions in PostgreSQL database
-- Date: 2026-11-26

-- 1. Update Hariharan role to PROJECT_MANAGER
UPDATE "users"
SET 
    "role" = 'PROJECT_MANAGER',
    "jobTitle" = 'Project Manager',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "email" = 'hariharan@sanjaysivasubramaniam255gma.onmicrosoft.com'
   OR "id" = '3dd47528-bb88-4afa-b714-6c78d1b628a4';

-- 2. General Query Template: Update any user role in PostgreSQL
-- Supported roles: 'ADMIN', 'PROJECT_MANAGER', 'TEAM_LEADER', 'MEMBER'
-- UPDATE "users"
-- SET 
--     "role" = 'PROJECT_MANAGER',
--     "jobTitle" = 'Project Manager',
--     "updatedAt" = CURRENT_TIMESTAMP
-- WHERE "email" = 'user@example.com';

-- 3. Verification Query
SELECT 
    "id", 
    "name", 
    "email", 
    "employeeId", 
    "role", 
    "jobTitle", 
    "status", 
    "updatedAt"
FROM "users"
ORDER BY "createdAt" DESC;
