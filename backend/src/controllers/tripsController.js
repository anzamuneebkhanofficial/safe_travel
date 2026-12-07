import { z } from 'zod';
import { pool } from '../config/db.js';
import { AppError } from '../errors/AppError.js';
import { generateToken, hashToken } from '../utils/crypto.js';
import { sendSuccess } from '../utils/response.js';

const stopInputSchema = z.object({
  placeId: z.string().min(1).max(300).optional(),
  ownLat: z.number().min(-90).max(90).optional(),
  ownLng: z.number().min(-180).max(180).optional(),
  label: z.string().max(80).optional(),
  stayMin: z.number().int().min(0).max(1440).default(0),
  preferredArrival: z.string().datetime().optional(),
  isOptional: z.boolean().default(false),
});

const tripInputSchema = z.object({
  title: z.string().min(1).max(120),
  vehicle: z.enum(['car', 'motorcycle', 'walking']).default('car'),
  departureAt: z.string().datetime().optional(),
  preferences: z.record(z.any()).default({}),
  stops: z.array(stopInputSchema).min(2).max(12),
});

export async function createTrip(req, res, next) {
  const client = await pool.connect();
  try {
    const input = tripInputSchema.parse(req.body);
    const token = generateToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await client.query('BEGIN');
    const tripRes = await client.query(
      `INSERT INTO trips (token_hash, title, vehicle, departure_at, preferences, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, expires_at AS "expiresAt"`,
      [
        tokenHash,
        input.title,
        input.vehicle,
        input.departureAt || null,
        JSON.stringify(input.preferences),
        expiresAt.toISOString(),
      ]
    );
    const trip = tripRes.rows[0];

    for (let i = 0; i < input.stops.length; i++) {
      const s = input.stops[i];
      await client.query(
        `INSERT INTO trip_stops (trip_id, position, place_id, own_lat, own_lng, label, stay_min, preferred_arrival, is_optional)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          trip.id,
          i,
          s.placeId || null,
          s.ownLat ?? null,
          s.ownLng ?? null,
          s.label || null,
          s.stayMin,
          s.preferredArrival || null,
          s.isOptional,
        ]
      );
    }

    await client.query('COMMIT');
    return sendSuccess(res, { id: trip.id, token, expiresAt: trip.expiresAt }, 201);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}

export async function getTrip(req, res, next) {
  try {
    const token = req.headers['x-trip-token'];
    if (!token) throw new AppError(403, 'FORBIDDEN', 'X-Trip-Token header is required.');

    const tripRes = await pool.query(
      `SELECT id, token_hash AS "tokenHash", title, vehicle, departure_at AS "departureAt",
              preferences, created_at AS "createdAt", updated_at AS "updatedAt", expires_at AS "expiresAt"
       FROM trips WHERE id = $1`,
      [req.params.id]
    );
    if (tripRes.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Trip not found.');
    const trip = tripRes.rows[0];

    if (trip.tokenHash !== hashToken(String(token))) {
      throw new AppError(403, 'FORBIDDEN', 'Invalid trip token.');
    }
    if (new Date(trip.expiresAt) <= new Date()) {
      throw new AppError(410, 'EXPIRED', 'This saved trip has expired.');
    }

    const stopsRes = await pool.query(
      `SELECT position, place_id AS "placeId", own_lat AS "ownLat", own_lng AS "ownLng",
              label, stay_min AS "stayMin", preferred_arrival AS "preferredArrival", is_optional AS "isOptional"
       FROM trip_stops WHERE trip_id = $1 ORDER BY position ASC`,
      [trip.id]
    );

    const { tokenHash: _, ...safeTrip } = trip;
    return sendSuccess(res, { ...safeTrip, stops: stopsRes.rows });
  } catch (err) {
    next(err);
  }
}

export async function deleteTrip(req, res, next) {
  try {
    const token = req.headers['x-trip-token'];
    if (!token) throw new AppError(403, 'FORBIDDEN', 'X-Trip-Token header is required.');

    const existing = await pool.query('SELECT token_hash FROM trips WHERE id = $1', [req.params.id]);
    if (existing.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Trip not found.');
    if (existing.rows[0].token_hash !== hashToken(String(token))) {
      throw new AppError(403, 'FORBIDDEN', 'Invalid trip token.');
    }

    await pool.query('DELETE FROM trips WHERE id = $1', [req.params.id]);
    return sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function updateTrip(req, res, next) {
  const client = await pool.connect();
  try {
    const token = req.headers['x-trip-token'];
    if (!token) throw new AppError(403, 'FORBIDDEN', 'X-Trip-Token header is required.');

    const input = tripInputSchema.parse(req.body);
    const existing = await client.query('SELECT token_hash, expires_at FROM trips WHERE id = $1', [req.params.id]);
    if (existing.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Trip not found.');
    if (existing.rows[0].token_hash !== hashToken(String(token))) {
      throw new AppError(403, 'FORBIDDEN', 'Invalid trip token.');
    }
    if (new Date(existing.rows[0].expires_at) <= new Date()) {
      throw new AppError(410, 'EXPIRED', 'This saved trip has expired.');
    }

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await client.query('BEGIN');
    await client.query(
      `UPDATE trips SET title = $1, vehicle = $2, departure_at = $3, preferences = $4, updated_at = now(), expires_at = $5 WHERE id = $6`,
      [input.title, input.vehicle, input.departureAt || null, JSON.stringify(input.preferences), expiresAt.toISOString(), req.params.id]
    );
    await client.query('DELETE FROM trip_stops WHERE trip_id = $1', [req.params.id]);
    for (let i = 0; i < input.stops.length; i++) {
      const s = input.stops[i];
      await client.query(
        `INSERT INTO trip_stops (trip_id, position, place_id, own_lat, own_lng, label, stay_min, preferred_arrival, is_optional)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [req.params.id, i, s.placeId || null, s.ownLat ?? null, s.ownLng ?? null, s.label || null, s.stayMin, s.preferredArrival || null, s.isOptional]
      );
    }
    await client.query('COMMIT');
    return sendSuccess(res, { id: req.params.id, updated: true, expiresAt: expiresAt.toISOString() });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}
