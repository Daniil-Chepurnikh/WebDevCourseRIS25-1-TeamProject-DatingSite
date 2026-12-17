import 'dotenv/config';
import { migrate } from '../scripts/migrate.js';
import { ensureDatabase } from './db.js';
import { TEST_DATABASE_URL } from './env.js';

export default async function setup(): Promise<void> {
  await ensureDatabase(TEST_DATABASE_URL);
  await migrate(TEST_DATABASE_URL);
}
