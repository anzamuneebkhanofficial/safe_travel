import pg from 'pg';
import { env } from './env.js';

const { Pool } = pg;

const useSsl =
  env.databaseSsl ||
  env.databaseUrl.includes('neon.tech') ||
  env.databaseUrl.includes('sslmode=require');

export const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  max: 3,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  allowExitOnIdle: true,
});
