import 'dotenv/config';
import { afterAll } from 'vitest';
import { TEST_DATABASE_URL, TEST_JWT_SECRET } from './env.js';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.JWT_SECRET ??= TEST_JWT_SECRET;
process.env.SEED_DEMO_PASSWORD ??= 'test-demo-password';

afterAll(async () => {
  const { pool } = await import('../src/db/pool.js');
  await pool.end();
});
