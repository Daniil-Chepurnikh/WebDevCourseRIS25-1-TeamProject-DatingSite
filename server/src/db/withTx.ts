import type { PoolClient } from 'pg';
import { pool } from './pool.js';

export async function withTx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // соединение могло быть уже разорвано
    }
    throw e;
  } finally {
    client.release();
  }
}
