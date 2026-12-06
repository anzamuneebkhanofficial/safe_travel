import { z } from 'zod';
import { pool } from '../config/db.js';
import { AppError } from '../errors/AppError.js';
import { hashToken } from '../utils/crypto.js';
import { sendSuccess } from '../utils/response.js';

const EXPIRY_HOURS = {
  accident: 2,
  traffic_block: 2,
  breakdown: 2,
  fog: 3,
  flood: 12,
  snow: 12,
  danger: 12,
  other: 12,
  road_closed: 24,
  damaged_road: 168,
};

const reportSchema = z.object({
  kind: z.enum([
    'accident',
    'traffic_block',
    'road_closed',
    'flood',
    'fog',
    'snow',
    'damaged_road',
    'breakdown',
    'danger',
    'other',
  ]),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  deviceId: z.string().uuid(),
  description: z.string().max(200).optional(),
});

const voteSchema = z.object({
  vote: z.enum(['still_there', 'gone']),
  deviceId: z.string().uuid(),
});

export async function getReports(req, res, next) {
  try {
    const resDb = await pool.query(
      `SELECT r.id, r.kind,
              CASE WHEN r.description_approved THEN r.description ELSE NULL END AS description,
              r.lat, r.lng, r.status, r.created_at AS "createdAt", r.expires_at AS "expiresAt",
              COUNT(*) FILTER (WHERE v.vote = 'still_there')::int AS "stillThereCount",
              COUNT(*) FILTER (WHERE v.vote = 'gone')::int AS "goneCount"
       FROM road_reports r
       LEFT JOIN report_votes v ON v.report_id = r.id
       WHERE r.status <> 'removed' AND r.expires_at > now()
       GROUP BY r.id
       ORDER BY r.created_at DESC
       LIMIT 100`
    );
    return sendSuccess(res, { reports: resDb.rows });
  } catch (err) {
    next(err);
  }
}

export async function postReport(req, res, next) {
  try {
    const input = reportSchema.parse(req.body);
    const deviceHash = hashToken(input.deviceId);

    const recent = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM road_reports
       WHERE device_hash = $1 AND created_at > now() - interval '1 hour'`,
      [deviceHash]
    );
    if (recent.rows[0].cnt >= 5) {
      throw new AppError(429, 'RATE_LIMITED', 'Hourly report limit (5) reached for this device.');
    }

    const hours = EXPIRY_HOURS[input.kind] || 12;
    const expiresAt = new Date(Date.now() + hours * 3600 * 1000);

    const inserted = await pool.query(
      `INSERT INTO road_reports (kind, description, lat, lng, device_hash, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, kind, lat, lng, status, created_at AS "createdAt", expires_at AS "expiresAt"`,
      [input.kind, input.description || null, input.lat, input.lng, deviceHash, expiresAt.toISOString()]
    );

    return sendSuccess(res, inserted.rows[0], 201);
  } catch (err) {
    next(err);
  }
}

export async function postReportVote(req, res, next) {
  try {
    const input = voteSchema.parse(req.body);
    const deviceHash = hashToken(input.deviceId);
    const reportId = req.params.id;

    const rep = await pool.query('SELECT device_hash FROM road_reports WHERE id = $1', [reportId]);
    if (rep.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Report not found.');
    if (rep.rows[0].device_hash === deviceHash) {
      throw new AppError(403, 'FORBIDDEN', 'You cannot vote on your own report.');
    }

    await pool.query(
      `INSERT INTO report_votes (report_id, device_hash, vote)
       VALUES ($1, $2, $3)
       ON CONFLICT (report_id, device_hash) DO UPDATE SET vote = EXCLUDED.vote`,
      [reportId, deviceHash, input.vote]
    );

    const counts = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE vote = 'still_there')::int AS still_there,
         COUNT(*) FILTER (WHERE vote = 'gone')::int AS gone
       FROM report_votes WHERE report_id = $1`,
      [reportId]
    );

    let nextStatus = 'unverified';
    if (counts.rows[0].gone >= 3) nextStatus = 'removed';
    else if (counts.rows[0].still_there >= 3) nextStatus = 'confirmed';

    await pool.query('UPDATE road_reports SET status = $1 WHERE id = $2', [nextStatus, reportId]);
    return sendSuccess(res, { status: nextStatus });
  } catch (err) {
    next(err);
  }
}
