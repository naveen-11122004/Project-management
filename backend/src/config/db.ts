import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import { env } from './env';

/**
 * PostgreSQL connection pool using 'pg'.
 * Configured using the existing DATABASE_URL or individual DB environment variables.
 */
export const pool = new Pool({
  connectionString: env.DATABASE_URL,
});

pool.on('error', (err) => {
  console.error('[DB] Unexpected error on idle PostgreSQL client:', err.message);
});

export const db = {
  query: <T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>> => {
    return pool.query<T>(text, params);
  },

  getClient: (): Promise<PoolClient> => {
    return pool.connect();
  },

  async testConnection(): Promise<{ success: boolean; error?: string }> {
    try {
      const client = await pool.connect();
      await client.query('SELECT 1');
      client.release();
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, error: message };
    }
  },

  async close(): Promise<void> {
    await pool.end();
  },
};

export default db;
