import { pool } from '../config/db.js';
import { COUNTRIES } from '../constants/countries.js';
import { AppError } from '../errors/AppError.js';
import { findActiveAdvisories } from '../repositories/advisoryRepository.js';
import { fetchPointConditions } from '../integrations/weather/weatherAdapter.js';
import { scoreWeatherPoint } from '../services/scoringService.js';
import { conditionsRequestSchema } from '../validators/routeValidator.js';
import { sendSuccess } from '../utils/response.js';

export async function getHealth(req, res, next) {
  try {
    await pool.query('SELECT 1');
    return sendSuccess(res, { status: 'ok', database: 'connected' });
  } catch {
    return next(new AppError(503, 'DB_UNAVAILABLE', 'Database is unavailable.'));
  }
}

export function getCountry(req, res, next) {
  const code = String(req.params.code || '').toUpperCase();
  const country = COUNTRIES[code];
  if (!country) {
    return next(new AppError(404, 'NOT_FOUND', `Country ${code} is not supported yet.`));
  }
  return sendSuccess(res, country);
}

export async function getAdvisories(req, res, next) {
  try {
    const countryCode = req.query.country ? String(req.query.country) : undefined;
    const { south, west, north, east } = req.query;
    let box;
    if (south && west && north && east) {
      box = {
        south: Number(south),
        west: Number(west),
        north: Number(north),
        east: Number(east),
      };
    }

    const { advisories, dbAvailable } = await findActiveAdvisories({ countryCode, box });
    return sendSuccess(res, { advisories, dbAvailable });
  } catch (err) {
    next(err);
  }
}

export async function postConditions(req, res, next) {
  try {
    const { points } = conditionsRequestSchema.parse(req.body);
    const observations = await Promise.all(points.map((pt) => fetchPointConditions(pt)));

    const warnings = [];
    let missing = 0;
    observations.forEach((obs) => {
      const scored = scoreWeatherPoint(obs);
      if (scored.missing) missing += 1;
      warnings.push(...scored.warnings);
    });

    const uniqueWarnings = Array.from(new Map(warnings.map((w) => [w.title, w])).values());
    const weatherStatus =
      missing / observations.length > 0.3 ? 'unknown' : 'ok';

    return sendSuccess(res, {
      warnings: uniqueWarnings,
      weatherStatus,
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
}
