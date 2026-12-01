import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

let cachedPool: Pool | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    return null;
  }
  if (!cachedPool) {
    cachedPool = new Pool({ connectionString: url });
  }
  return drizzle(cachedPool, { schema });
}
