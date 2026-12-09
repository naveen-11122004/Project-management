import fs from 'fs';
import path from 'path';
import { db } from '../config/db';

const MIGRATIONS_DIR = path.resolve(__dirname, '../../migrations');
const ADVISORY_LOCK_ID = 714283492; // Unique 32-bit integer for application migration lock

export interface MigrationResult {
  totalFiles: number;
  executedCount: number;
  pendingCount: number;
  appliedMigrations: string[];
  skippedMigrations: string[];
}

/**
 * Ensures the `schema_migrations` tracking table exists.
 * If the database already has existing tables from previous setups (before migrations),
 * it baselines `001_initial_schema.sql` so that existing data and tables are preserved.
 */
async function ensureMigrationTable(client: import('pg').PoolClient): Promise<void> {
  // Check if schema_migrations exists
  const tableCheck = await client.query<{ exists: boolean }>(`
    SELECT EXISTS (
      SELECT 1 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
        AND table_name = 'schema_migrations'
    ) AS "exists";
  `);

  const migrationTableExists = tableCheck.rows[0]?.exists;

  if (!migrationTableExists) {
    // Create tracking table
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        migration_name VARCHAR(255) NOT NULL UNIQUE,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Check if there are pre-existing tables in the database (baseline strategy)
    const existingTablesRes = await client.query<{ table_name: string }>(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
        AND table_name != 'schema_migrations'
        AND table_type = 'BASE TABLE';
    `);

    const existingTables = existingTablesRes.rows.map((r) => r.table_name);

    // If core tables (like users, projects, etc.) already exist, baseline 001_initial_schema.sql
    if (existingTables.length > 0) {
      const baselineFile = '001_initial_schema.sql';
      await client.query(
        `INSERT INTO schema_migrations (migration_name) VALUES ($1) ON CONFLICT DO NOTHING;`,
        [baselineFile]
      );
      console.log(`[DATABASE] Existing database detected (${existingTables.length} tables found).`);
      console.log(`[DATABASE] Baselined initial migration: ${baselineFile}`);
    }
  }
}

/**
 * Reads and sorts all SQL migration files from the migrations folder in ascending order.
 */
function getMigrationFiles(): string[] {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    fs.mkdirSync(MIGRATIONS_DIR, { recursive: true });
    return [];
  }

  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
}

/**
 * Runs the database migration system.
 * Prevents concurrent runs using PostgreSQL advisory locks.
 * Tracks migrations in `schema_migrations`.
 * Provides detailed terminal logs.
 */
export async function runMigrations(): Promise<MigrationResult> {
  console.log('==================================================');
  console.log('DATABASE MIGRATION SYSTEM\n');
  console.log('[DB] Connecting to PostgreSQL...');

  let client: import('pg').PoolClient;
  try {
    client = await db.getClient();
    console.log('[DB] Database connection successful.\n');
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error('==================================================');
    console.error('[ERROR] Failed to connect to PostgreSQL database.');
    console.error(`[ERROR] Details: ${errorMsg}`);
    console.error('[SERVER] Backend startup aborted because database connection failed.');
    console.error('==================================================');
    throw err;
  }

  let lockAcquired = false;

  try {
    // Acquire PostgreSQL advisory lock for safe concurrent operations
    await client.query('SELECT pg_advisory_lock($1);', [ADVISORY_LOCK_ID]);
    lockAcquired = true;

    // Ensure schema_migrations table and baseline check
    await ensureMigrationTable(client);

    // Read migration files
    console.log('[MIGRATION] Checking migration files...');
    const allFiles = getMigrationFiles();
    console.log(`[MIGRATION] Found ${allFiles.length} migration file${allFiles.length === 1 ? '' : 's'}.\n`);

    // Fetch already executed migrations
    console.log('[MIGRATION] Checking previously executed migrations...');
    const executedRes = await client.query<{ migration_name: string }>(`
      SELECT migration_name FROM schema_migrations ORDER BY id ASC;
    `);
    const executedSet = new Set(executedRes.rows.map((r) => r.migration_name));

    const pendingFiles = allFiles.filter((file) => !executedSet.has(file));
    const alreadyExecutedFiles = allFiles.filter((file) => executedSet.has(file));

    console.log(`[MIGRATION] ${alreadyExecutedFiles.length} migration${alreadyExecutedFiles.length === 1 ? '' : 's'} already executed.`);
    console.log(`[MIGRATION] ${pendingFiles.length} pending migration${pendingFiles.length === 1 ? '' : 's'} detected.\n`);

    // Log already executed migrations
    for (const file of alreadyExecutedFiles) {
      console.log(`[MIGRATION] Skipping:\n${file}`);
      console.log('[STATUS] Already migrated.');
      console.log('[DATABASE] No changes required.\n');
    }

    if (pendingFiles.length === 0) {
      console.log('==================================================');
      console.log('[DATABASE] No pending migrations found.');
      console.log('[DATABASE] Database is already up to date.');
      console.log('==================================================\n');

      return {
        totalFiles: allFiles.length,
        executedCount: alreadyExecutedFiles.length,
        pendingCount: 0,
        appliedMigrations: [],
        skippedMigrations: alreadyExecutedFiles,
      };
    }

    console.log('---');
    console.log('EXECUTING MIGRATIONS\n');

    const appliedMigrations: string[] = [];

    // Execute each pending migration in a transaction
    for (const file of pendingFiles) {
      const filePath = path.join(MIGRATIONS_DIR, file);
      console.log(`[MIGRATION] Starting: ${file}`);
      console.log(`[STATUS] Pending migration.`);

      const sqlContent = fs.readFileSync(filePath, 'utf8');

      try {
        console.log('[MIGRATION] Executing SQL queries...');
        await client.query('BEGIN;');

        // Execute migration SQL content
        await client.query(sqlContent);

        // Record in schema_migrations table
        await client.query(
          `INSERT INTO schema_migrations (migration_name) VALUES ($1);`,
          [file]
        );

        await client.query('COMMIT;');

        console.log('[MIGRATION] SQL execution successful.');
        console.log('[DATABASE] Table/Schema changes successfully applied.');
        console.log(`[MIGRATION] Successfully migrated:\n${file}`);
        console.log('[MIGRATION] Recorded in schema_migrations table.\n---\n');

        appliedMigrations.push(file);
      } catch (migrationError: unknown) {
        await client.query('ROLLBACK;').catch(() => {});
        const errorDetails = migrationError instanceof Error ? migrationError.message : String(migrationError);

        console.error('==================================================');
        console.error(`[ERROR] Migration failed:\n${file}\n`);
        console.error('[ERROR] Database migration was unsuccessful.\n');
        console.error(`[ERROR] Details:\n${errorDetails}\n`);
        console.error('[DATABASE] Transaction rolled back where possible.\n');
        console.error('[SERVER] Backend startup aborted because database migrations failed.');
        console.error('==================================================');

        throw migrationError;
      }
    }

    console.log('[DATABASE] All pending migrations completed successfully.');
    console.log('[DATABASE] Database schema is now up to date.');
    console.log('==================================================\n');

    return {
      totalFiles: allFiles.length,
      executedCount: alreadyExecutedFiles.length + appliedMigrations.length,
      pendingCount: pendingFiles.length - appliedMigrations.length,
      appliedMigrations,
      skippedMigrations: alreadyExecutedFiles,
    };
  } finally {
    if (lockAcquired) {
      await client.query('SELECT pg_advisory_unlock($1);', [ADVISORY_LOCK_ID]).catch(() => {});
    }
    client.release();
  }
}
