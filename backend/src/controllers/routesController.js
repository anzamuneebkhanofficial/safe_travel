import { routesRequestSchema } from '../validators/routeValidator.js';
import { computeGoogleRoutes } from '../integrations/google-maps/routesAdapter.js';
import { fetchPointConditions } from '../integrations/weather/weatherAdapter.js';
import { findActiveAdvisories } from '../repositories/advisoryRepository.js';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { AppError } from '../errors/AppError.js';
import { scoreRoute, rankRoutes, haversineMeters } from '../services/scoringService.js';
import { consumeDailyQuota } from '../services/usageService.js';
import { sendSuccess } from '../utils/response.js';

export async function postRoutes(req, res, next) {
  try {
    const input = routesRequestSchema.parse(req.body);

    await consumeDailyQuota('routes');

    const rawRoutes = await computeGoogleRoutes({
      origin: input.origin,
      destination: input.destination,
      stops: input.stops,
      vehicle: input.vehicle,
      departureTime: input.departureTime,
      avoid: input.avoid,
    });

    const { advisories, dbAvailable } = await findActiveAdvisories({});

    let activeReports = [];
    if (input.consider.reports !== false && dbAvailable) {
      try {
        const repRes = await pool.query(
          `SELECT id, kind, lat, lng, status FROM road_reports WHERE status = 'confirmed' AND expires_at > now() LIMIT 100`
        );
        activeReports = repRes.rows;
      } catch {
        activeReports = [];
      }
    }

    const scoredRoutes = await Promise.all(
      rawRoutes.map(async (route) => {
        const keyPoints =
          route.samplePoints.length > 6
            ? route.samplePoints.filter((_, i) => i % 2 === 0).slice(0, 6)
            : route.samplePoints;

        const settled = await Promise.allSettled(
          keyPoints.map((pt) => fetchPointConditions({ lat: pt.lat, lng: pt.lng }))
        );
        const weatherObservations = settled.map((r) =>
          r.status === 'fulfilled' ? r.value : { status: 'unknown', freshness: 'stale' }
        );

        const scoring = scoreRoute({
          samplePoints: keyPoints,
          weatherObservations,
          advisories,
          vehicle: input.vehicle,
          consider: input.consider,
        });

        // Merge confirmed community reports (+10 risk if within 3km of route sample points)
        const matchedReports = activeReports.filter((rep) =>
          keyPoints.some((pt) => haversineMeters(pt.lat, pt.lng, rep.lat, rep.lng) <= 3000)
        );
        if (matchedReports.length > 0) {
          scoring.risk = Math.min(100, scoring.risk + 10);
          matchedReports.forEach((rep) => {
            scoring.warnings.push({
              kind: rep.kind,
              severity: 'medium',
              title: `Community confirmed: ${rep.kind.replace('_', ' ')}`,
              source: 'Community confirmed',
            });
          });
        }

        const delaySec = Math.max(0, route.durationSec - route.staticDurationSec);

        return {
          ...route,
          delaySec,
          ...scoring,
          checkedAt: new Date().toISOString(),
        };
      })
    );

    const ranked = rankRoutes(scoredRoutes, input.mode);

    return sendSuccess(res, {
      routes: ranked,
      advisoriesChecked: dbAvailable,
      mode: input.mode,
      vehicle: input.vehicle,
    });
  } catch (err) {
    next(err);
  }
}

export async function postDepartureOptions(req, res, next) {
  try {
    const base = routesRequestSchema.parse(req.body);
    const times = Array.isArray(req.body.departureTimes) && req.body.departureTimes.length === 3
      ? req.body.departureTimes
      : [
          new Date().toISOString(),
          new Date(Date.now() + 3 * 3600 * 1000).toISOString(),
          new Date(Date.now() + 6 * 3600 * 1000).toISOString(),
        ];

    await consumeDailyQuota('routes');
    const rawRoutes = await computeGoogleRoutes({
      origin: base.origin,
      destination: base.destination,
      stops: base.stops,
      vehicle: base.vehicle,
      avoid: base.avoid,
    });
    const best = rawRoutes[0];
    const { advisories } = await findActiveAdvisories({});

    const options = await Promise.all(
      times.map(async (timeIso) => {
        const obs = await Promise.all(
          best.samplePoints.map((pt) => fetchPointConditions({ lat: pt.lat, lng: pt.lng, etaIso: timeIso }))
        );
        const scored = scoreRoute({
          samplePoints: best.samplePoints,
          weatherObservations: obs,
          advisories,
          vehicle: base.vehicle,
          consider: base.consider,
        });
        return {
          departureTime: timeIso,
          durationSec: best.durationSec,
          distanceMeters: best.distanceMeters,
          risk: scored.risk,
          topWarning: scored.warnings[0]?.title || null,
        };
      })
    );

    return sendSuccess(res, { options });
  } catch (err) {
    next(err);
  }
}

export async function postOptimizeOrder(req, res, next) {
  try {
    const input = routesRequestSchema.parse(req.body);
    if (input.stops.length < 2) {
      throw new AppError(400, 'INVALID_INPUT', 'At least 2 stops are required to optimize order.');
    }
    await consumeDailyQuota('routes');

    if (!env.googleMapsServerKey) {
      return sendSuccess(res, {
        order: input.stops.map((_, i) => i),
        simulated: true,
      });
    }

    const toWp = (pt) =>
      pt.placeId ? { placeId: pt.placeId } : { location: { latLng: { latitude: pt.lat, longitude: pt.lng } } };

    const resApi = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': env.googleMapsServerKey,
        'X-Goog-FieldMask': 'routes.optimizedIntermediateWaypointIndex,routes.duration,routes.distanceMeters',
      },
      body: JSON.stringify({
        origin: toWp(input.origin),
        destination: toWp(input.destination),
        intermediates: input.stops.map((s) => toWp(s.point)),
        travelMode: input.vehicle === 'motorcycle' ? 'TWO_WHEELER' : 'DRIVE',
        optimizeWaypointOrder: true,
      }),
    });

    if (!resApi.ok) throw new AppError(502, 'UPSTREAM_FAILED', 'Could not optimize stop order.');
    const json = await resApi.json();
    const r = json.routes?.[0];
    if (!r) throw new AppError(404, 'NO_ROUTE', 'No route found for optimization.');

    return sendSuccess(res, {
      order: r.optimizedIntermediateWaypointIndex || input.stops.map((_, i) => i),
      durationSec: Number(String(r.duration || '0s').replace('s', '')) || 0,
      distanceMeters: r.distanceMeters || 0,
    });
  } catch (err) {
    next(err);
  }
}
