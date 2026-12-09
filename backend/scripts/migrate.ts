import { runMigrations } from '../src/services/migration.service';
import { db } from '../src/config/db';

async function main() {
  try {
    await runMigrations();
    process.exit(0);
  } catch (error) {
    console.error('[CLI] Migration process failed.');
    process.exit(1);
  } finally {
    await db.close().catch(() => {});
  }
}

void main();
