import { z } from 'zod';
import { pool } from '../config/db.js';
import { AppError } from '../errors/AppError.js';
import { generateToken, hashToken } from '../utils/crypto.js';
import { sendSuccess } from '../utils/response.js';

const createShareSchema = z.object({
  destinationLabel: z.string().min(1).max(80),
  hours: z.number().int().min(1).max(24).default(6),
});

const updateShareSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export async function createShare(req, res, next) {
  try {
    const input = createShareSchema.parse(req.body);
    const viewToken = generateToken();
    const ownerToken = generateToken();
    const expiresAt = new Date(Date.now() + input.hours * 3600 * 1000);

    await pool.query(
      `INSERT INTO trip_shares (view_token_hash, owner_token_hash, destination_label, expires_at)
       VALUES ($1, $2, $3, $4)`,
      [hashToken(viewToken), hashToken(ownerToken), input.destinationLabel, expiresAt.toISOString()]
    );

    return sendSuccess(res, { viewToken, ownerToken, expiresAt: expiresAt.toISOString() }, 201);
  } catch (err) {
    next(err);
  }
}

export async function getShare(req, res, next) {
  try {
    const viewHash = hashToken(req.params.token);
    const resDb = await pool.query(
      `SELECT destination_label AS "destinationLabel", last_lat AS "lastLat", last_lng AS "lastLng",
              last_seen_at AS "lastSeenAt", ended_at AS "endedAt", expires_at AS "expiresAt"
       FROM trip_shares WHERE view_token_hash = $1`,
      [viewHash]
    );
    if (resDb.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Shared trip not found.');
    const row = resDb.rows[0];
    if (row.endedAt || new Date(row.expiresAt) <= new Date()) {
      throw new AppError(410, 'EXPIRED', 'This shared trip has ended or expired.');
    }
    return sendSuccess(res, row);
  } catch (err) {
    next(err);
  }
}

export async function patchShare(req, res, next) {
  try {
    const ownerToken = req.headers['x-share-owner-token'];
    if (!ownerToken) throw new AppError(403, 'FORBIDDEN', 'Owner token required.');
    const input = updateShareSchema.parse(req.body);

    const resDb = await pool.query(
      `UPDATE trip_shares
       SET last_lat = $1, last_lng = $2, last_seen_at = now()
       WHERE owner_token_hash = $3 AND ended_at IS NULL AND expires_at > now()
       RETURNING last_seen_at AS "lastSeenAt"`,
      [input.lat, input.lng, hashToken(String(ownerToken))]
    );
    if (resDb.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Active share not found.');
    return sendSuccess(res, resDb.rows[0]);
  } catch (err) {
    next(err);
  }
}

export async function deleteShare(req, res, next) {
  try {
    const ownerToken = req.headers['x-share-owner-token'];
    if (!ownerToken) throw new AppError(403, 'FORBIDDEN', 'Owner token required.');
    const resDb = await pool.query(
      `UPDATE trip_shares SET ended_at = now() WHERE owner_token_hash = $1 RETURNING id`,
      [hashToken(String(ownerToken))]
    );
    if (resDb.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Share not found.');
    return sendSuccess(res, { ended: true });
  } catch (err) {
    next(err);
  }
}
