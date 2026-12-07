import { env } from '../../config/env.js';
import { AppError } from '../../errors/AppError.js';

function toWaypoint(point) {
  if (point.placeId) return { placeId: point.placeId };
  return { location: { latLng: { latitude: point.lat, longitude: point.lng } } };
}

async function fetchWithRetry(url, options) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timer);
      if (res.ok || res.status < 500 || attempt === 1) {
        return res;
      }
    } catch (err) {
      clearTimeout(timer);
      if (attempt === 1) throw err;
    }
  }
}

export async function computeGoogleRoutes({
  origin,
  destination,
  stops = [],
  vehicle = 'car',
  departureTime,
  avoid = {},
}) {
  if (!env.googleMapsServerKey) {
    // Graceful local-dev fallback when API key is not configured yet
    const oLat = origin.lat ?? 31.5204;
    const oLng = origin.lng ?? 74.3587;
    const dLat = destination.lat ?? 33.6844;
    const dLng = destination.lng ?? 73.0479;
    const midLat = (oLat + dLat) / 2;
    const midLng = (oLng + dLng) / 2;

    return [
      {
        index: 0,
        summary: 'M-2 Motorway (Simulated — add GOOGLE_MAPS_SERVER_KEY for live routes)',
        distanceMeters: 375000,
        durationSec: 15600,
        staticDurationSec: 14400,
        polyline: null,
        samplePoints: [
          { lat: oLat, lng: oLng },
          { lat: midLat, lng: midLng },
          { lat: dLat, lng: dLng },
        ],
        steps: [
          { instruction: 'Head north toward M-2 Motorway', distanceMeters: 12000, durationSec: 900 },
          { instruction: 'Continue on M-2 Motorway', distanceMeters: 350000, durationSec: 13800 },
          { instruction: 'Arrive at destination', distanceMeters: 13000, durationSec: 900 },
        ],
      },
      {
        index: 1,
        summary: 'GT Road / N-5 (Simulated)',
        distanceMeters: 295000,
        durationSec: 18900,
        staticDurationSec: 17100,
        polyline: null,
        samplePoints: [
          { lat: oLat, lng: oLng },
          { lat: midLat + 0.05, lng: midLng - 0.05 },
          { lat: dLat, lng: dLng },
        ],
        steps: [
          { instruction: 'Head north on GT Road (N-5)', distanceMeters: 295000, durationSec: 18900 },
        ],
      },
    ];
  }

  const isWalking = vehicle === 'walking';
  const travelMode =
    isWalking ? 'WALK' : vehicle === 'motorcycle' ? 'TWO_WHEELER' : 'DRIVE';

  const body = {
    origin: toWaypoint(origin),
    destination: toWaypoint(destination),
    intermediates: stops.map((s) => toWaypoint(s.point)),
    travelMode,
    polylineQuality: 'HIGH_QUALITY',
    computeAlternativeRoutes: stops.length === 0,
    ...(!isWalking
      ? {
          routingPreference: 'TRAFFIC_AWARE',
          extraComputations: ['TRAFFIC_ON_POLYLINE'],
          routeModifiers: {
            avoidTolls: Boolean(avoid.tolls),
            avoidHighways: Boolean(avoid.highways),
            avoidFerries: avoid.ferries !== false,
          },
          ...(departureTime && departureTime !== 'now' ? { departureTime } : {}),
        }
      : {}),
  };

  const res = await fetchWithRetry(
    'https://routes.googleapis.com/directions/v2:computeRoutes',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': env.googleMapsServerKey,
        'X-Goog-FieldMask':
          'routes.duration,routes.staticDuration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.description,routes.travelAdvisory.speedReadingIntervals,routes.legs.steps.navigationInstruction,routes.legs.steps.distanceMeters,routes.legs.steps.staticDuration,routes.legs.steps.startLocation,routes.legs.steps.endLocation',
      },
      body: JSON.stringify(body),
    }
  );

  if (!res.ok) {
    throw new AppError(502, 'UPSTREAM_FAILED', 'Google Routes API request failed.');
  }

  const json = await res.json();
  const routes = json.routes || [];
  if (routes.length === 0) {
    throw new AppError(404, 'NO_ROUTE', 'No route found between the selected points.');
  }

  return routes.map((r, index) => {
    const durationSec = Number(String(r.duration || '0s').replace('s', '')) || 0;
    const staticDurationSec = Number(String(r.staticDuration || '0s').replace('s', '')) || durationSec;
    const steps = (r.legs || []).flatMap((leg) =>
      (leg.steps || []).map((st) => ({
        instruction: st.navigationInstruction?.instructions || 'Continue',
        maneuver: st.navigationInstruction?.maneuver || 'STRAIGHT',
        distanceMeters: st.distanceMeters || 0,
        durationSec: Number(String(st.staticDuration || '0s').replace('s', '')) || 0,
        lat: st.startLocation?.latLng?.latitude,
        lng: st.startLocation?.latLng?.longitude,
        endLat: st.endLocation?.latLng?.latitude,
        endLng: st.endLocation?.latLng?.longitude,
      }))
    );

    const stepCoords = steps.filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number');
    const samplePoints = sampleEvenly(stepCoords, 12);
    const firstStep = steps[0];
    const lastStep = steps[steps.length - 1];

    return {
      index,
      summary: r.description || `Route ${index + 1}`,
      distanceMeters: r.distanceMeters || 0,
      durationSec,
      staticDurationSec,
      polyline: r.polyline?.encodedPolyline || null,
      speedReadingIntervals: r.travelAdvisory?.speedReadingIntervals || [],
      startLocation:
        typeof firstStep?.lat === 'number' && typeof firstStep?.lng === 'number'
          ? { lat: firstStep.lat, lng: firstStep.lng }
          : null,
      endLocation:
        typeof lastStep?.endLat === 'number' && typeof lastStep?.endLng === 'number'
          ? { lat: lastStep.endLat, lng: lastStep.lng }
          : null,
      samplePoints,
      steps,
    };
  });
}

function sampleEvenly(points, maxPoints) {
  if (points.length <= maxPoints) return points.map(({ lat, lng }) => ({ lat, lng }));
  const result = [];
  const step = (points.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i++) {
    const p = points[Math.round(i * step)];
    result.push({ lat: p.lat, lng: p.lng });
  }
  return result;
}
