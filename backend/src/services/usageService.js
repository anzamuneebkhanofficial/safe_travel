import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { AppError } from '../errors/AppError.js';

export async function consumeDailyQuota(service) {
  const limit = env.dailyLimits[service];
  if (limit === undefined) return;

  try {
    const res = await pool.query(
      `INSERT INTO api_usage_daily (day, service, calls)
       VALUES (CURRENT_DATE, $1, 1)
       ON CONFLICT (day, service)
       DO UPDATE SET calls = api_usage_daily.calls + 1
       WHERE api_usage_daily.calls < $2
       RETURNING calls`,
      [service, limit]
    );

    if (res.rowCount === 0) {
      throw new AppError(
        503,
        'DAILY_LIMIT',
        `Daily ${service} quota reached. Please try again tomorrow.`
      );
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      503,
      'DB_UNAVAILABLE',
      'Cannot verify API usage limits while database is unavailable.'
    );
  }
}
