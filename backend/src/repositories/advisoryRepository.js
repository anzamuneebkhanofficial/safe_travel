import { pool } from '../config/db.js';

export async function findActiveAdvisories({ countryCode, box }) {
  try {
    const params = [];
    const conditions = ['a.expires_at > now()', 'a.starts_at <= now()'];

    if (countryCode) {
      params.push(countryCode.toUpperCase());
      conditions.push(`a.country_code = $${params.length}`);
    }

    if (box) {
      params.push(box.south, box.north, box.west, box.east);
      const idx = params.length - 3;
      conditions.push(
        `a.lat BETWEEN $${idx} AND $${idx + 1} AND a.lng BETWEEN $${idx + 2} AND $${idx + 3}`
      );
    }

    const sql = `
      SELECT
        a.id, a.country_code AS "countryCode", a.kind, a.severity,
        a.full_closure AS "fullClosure", a.title, a.details,
        a.source_url AS "sourceUrl", a.lat, a.lng, a.radius_m AS "radiusM",
        a.starts_at AS "startsAt", a.expires_at AS "expiresAt",
        s.name AS "sourceName", s.website_url AS "sourceWebsite"
      FROM advisories a
      JOIN advisory_sources s ON s.id = a.source_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY a.severity DESC, a.starts_at DESC
      LIMIT 100
    `;

    const res = await pool.query(sql, params);
    return { advisories: res.rows, dbAvailable: true };
  } catch {
    return { advisories: [], dbAvailable: false };
  }
}
