import 'dotenv/config';
import { pool } from '../src/config/db.js';

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sourceRes = await client.query(
      `INSERT INTO advisory_sources (name, website_url)
       VALUES ($1, $2)
       ON CONFLICT (name) DO UPDATE SET website_url = EXCLUDED.website_url
       RETURNING id`,
      ['NHMP Travel Advisory', 'https://nhmp.gov.pk']
    );
    const sourceId = sourceRes.rows[0].id;

    const now = new Date();
    const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    await client.query(
      `INSERT INTO advisories (
        source_id, country_code, kind, severity, full_closure,
        title, details, source_url, lat, lng, radius_m, starts_at, expires_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      ON CONFLICT (source_url, lat, lng, starts_at) DO NOTHING`,
      [
        sourceId,
        'PK',
        'fog',
        'medium',
        false,
        'Dense fog advisory on M-2 Motorway (Lahore–Sheikhupura)',
        'Visibility may drop below 200m during late night and early morning hours. Use fog lights and maintain safe distance.',
        'https://nhmp.gov.pk/advisories/m2-fog',
        31.65,
        74.05,
        15000,
        now.toISOString(),
        expires.toISOString(),
      ]
    );

    await client.query('COMMIT');
    console.log('Seed complete.');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
