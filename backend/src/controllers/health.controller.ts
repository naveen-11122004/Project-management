import type { Request, Response } from 'express';
import { prisma } from '../config/prisma';

/**
 * GET /api/health - public liveness/readiness probe that also confirms the
 * PostgreSQL connection.
 */
export async function health(_req: Request, res: Response): Promise<void> {
  let database: 'UP' | 'DOWN' = 'DOWN';

  try {
    await prisma.$queryRaw`SELECT 1`;
    database = 'UP';
  } catch (error) {
    console.error('[health] database check failed', error);
  }

  res.status(database === 'UP' ? 200 : 503).json({
    success: true,
    data: {
      status: database === 'UP' ? 'UP' : 'DEGRADED',
      application: 'flowexec-backend',
      database,
      timestamp: new Date().toISOString(),
    },
  });
}
