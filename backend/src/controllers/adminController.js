import crypto from 'node:crypto';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { AppError } from '../errors/AppError.js';
import { signSession } from '../utils/crypto.js';
import { sendSuccess } from '../utils/response.js';

export function postAdminSession(req, res, next) {
  try {
    const { password } = z.object({ password: z.string().min(1) }).parse(req.body);
    const expectedHash = process.env.ADMIN_PASSWORD_HASH;
    if (!expectedHash) {
      throw new AppError(503, 'NOT_CONFIGURED', 'ADMIN_PASSWORD_HASH is not configured.');
    }
    const actualHash = crypto.createHash('sha256').update(password).digest('hex');
    if (actualHash !== expectedHash) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid admin password.');
    }

    const token = signSession({ role: 'admin', exp: Date.now() + 8 * 3600 * 1000 });
    const secureFlag = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    res.setHeader(
      'Set-Cookie',
      `st_admin=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800${secureFlag}`
    );
    return sendSuccess(res, { authenticated: true });
  } catch (err) {
    next(err);
  }
}

export function deleteAdminSession(_req, res) {
  res.setHeader('Set-Cookie', 'st_admin=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  return sendSuccess(res, { authenticated: false });
}

export async function getAdminReports(_req, res, next) {
  try {
    const resDb = await pool.query(
      `SELECT id, kind, description, description_approved AS "descriptionApproved",
              status, created_at AS "createdAt", expires_at AS "expiresAt"
       FROM road_reports ORDER BY created_at DESC LIMIT 100`
    );
    return sendSuccess(res, { reports: resDb.rows });
  } catch (err) {
    next(err);
  }
}

export async function patchAdminReport(req, res, next) {
  try {
    const input = z
      .object({
        status: z.enum(['unverified', 'confirmed', 'removed']).optional(),
        descriptionApproved: z.boolean().optional(),
      })
      .parse(req.body);

    const resDb = await pool.query(
      `UPDATE road_reports
       SET status = COALESCE($1, status),
           description_approved = COALESCE($2, description_approved)
       WHERE id = $3
       RETURNING id, status, description_approved AS "descriptionApproved"`,
      [input.status ?? null, input.descriptionApproved ?? null, req.params.id]
    );
    if (resDb.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Report not found.');
    return sendSuccess(res, resDb.rows[0]);
  } catch (err) {
    next(err);
  }
}

export async function getAdminSources(_req, res, next) {
  try {
    const resDb = await pool.query('SELECT id, name, website_url AS "websiteUrl" FROM advisory_sources ORDER BY id ASC');
    return sendSuccess(res, { sources: resDb.rows });
  } catch (err) {
    next(err);
  }
}

export async function postAdminSource(req, res, next) {
  try {
    const input = z.object({ name: z.string().min(2).max(100), websiteUrl: z.string().url() }).parse(req.body);
    const resDb = await pool.query(
      'INSERT INTO advisory_sources (name, website_url) VALUES ($1, $2) RETURNING id, name, website_url AS "websiteUrl"',
      [input.name, input.websiteUrl]
    );
    return sendSuccess(res, resDb.rows[0], 201);
  } catch (err) {
    next(err);
  }
}

export async function postAdminAdvisory(req, res, next) {
  try {
    const input = z
      .object({
        sourceId: z.number().int().positive(),
        countryCode: z.string().length(2).default('PK'),
        kind: z.enum(['closure', 'construction', 'restriction', 'event', 'flood', 'fog', 'snow', 'landslide', 'wildfire', 'hazard']),
        severity: z.enum(['low', 'medium', 'high']),
        fullClosure: z.boolean().default(false),
        title: z.string().min(3).max(120),
        details: z.string().max(500).optional(),
        sourceUrl: z.string().url(),
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        radiusM: z.number().int().min(50).max(20000).default(5000),
        hoursValid: z.number().int().min(1).max(720).default(24),
      })
      .parse(req.body);

    const startsAt = new Date();
    const expiresAt = new Date(startsAt.getTime() + input.hoursValid * 3600 * 1000);

    const resDb = await pool.query(
      `INSERT INTO advisories (source_id, country_code, kind, severity, full_closure, title, details, source_url, lat, lng, radius_m, starts_at, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING id, title, severity, full_closure AS "fullClosure", expires_at AS "expiresAt"`,
      [
        input.sourceId,
        input.countryCode.toUpperCase(),
        input.kind,
        input.severity,
        input.fullClosure,
        input.title,
        input.details || null,
        input.sourceUrl,
        input.lat,
        input.lng,
        input.radiusM,
        startsAt.toISOString(),
        expiresAt.toISOString(),
      ]
    );
    return sendSuccess(res, resDb.rows[0], 201);
  } catch (err) {
    next(err);
  }
}
