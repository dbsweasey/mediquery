import { Pool } from 'pg';

// One shared pool for auth and app data, reused across dev hot reloads.
const globalForPg = globalThis as unknown as { pgPool?: Pool };

export const pool =
  globalForPg.pgPool ?? new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

if (process.env.NODE_ENV !== 'production') globalForPg.pgPool = pool;
