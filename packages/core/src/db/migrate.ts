/**
 * Applies SQL migrations from ./drizzle. Runs as a one-shot container
 * (`migrate` service in docker-compose) before the API and worker start.
 */
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { loadConfig } from '../config.ts';
import { createDb } from './client.ts';

const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url));

const config = loadConfig();
const { db, pool } = createDb(config.DATABASE_URL);

try {
  await migrate(db, { migrationsFolder });
  console.log('migrations applied');
} finally {
  await pool.end();
}
