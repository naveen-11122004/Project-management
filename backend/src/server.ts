import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { runMigrations } from './services/migration.service';

async function startServer() {
  try {
    // 1. Run automatic database migration system
    await runMigrations();

    // 2. Start Express server after successful migration
    console.log('[SERVER] Starting Express server...\n');
    const app = createApp();

    const server = app.listen(env.PORT, '0.0.0.0', () => {
      console.log(`[SERVER] Backend running on port ${env.PORT}.`);
      console.log(`[SERVER] API endpoint: http://localhost:${env.PORT}/api`);
      console.log('==================================================\n');
    });

    // Graceful shutdown handling
    async function shutdown(signal: string): Promise<void> {
      console.log(`\n[SERVER] ${signal} received, shutting down gracefully...`);
      server.close(() => {
        prisma
          .$disconnect()
          .catch((error) => console.error('[SERVER] Error disconnecting Prisma:', error))
          .finally(() => {
            console.log('[SERVER] Backend shutdown complete.');
            process.exit(0);
          });
      });
    }

    process.on('SIGINT', () => void shutdown('SIGINT'));
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
  } catch (error) {
    console.error('\n[FATAL] Server startup aborted due to migration/database initialization error.');
    process.exit(1);
  }
}

void startServer();
