import { describe, it, expect } from 'vitest';
import { scoreRoute, rankRoutes } from '../src/services/scoringService.js';

describe('scoringService', () => {
  it('marks route weatherUnknown when >30% of points are missing weather', () => {
    const res = scoreRoute({
      samplePoints: [
        { lat: 31.5, lng: 74.3 },
        { lat: 32.0, lng: 74.0 },
        { lat: 33.6, lng: 73.0 },
      ],
      weatherObservations: [
        { status: 'ok', visibilityMeters: 5000 },
        { status: 'unknown' },
        { status: 'unknown' },
      ],
    });
    expect(res.weatherUnknown).toBe(true);
  });

  it('applies motorcycle 1.5x multiplier to rain, wind, heat, smog', () => {
    const car = scoreRoute({
      samplePoints: [{ lat: 31.5, lng: 74.3 }],
      weatherObservations: [{ status: 'ok', rainLevel: 'moderate', windKmh: 65 }],
      vehicle: 'car',
    });
    const moto = scoreRoute({
      samplePoints: [{ lat: 31.5, lng: 74.3 }],
      weatherObservations: [{ status: 'ok', rainLevel: 'moderate', windKmh: 65 }],
      vehicle: 'motorcycle',
    });
    expect(car.risk).toBe(20); // 10 rain + 10 wind
    expect(moto.risk).toBe(30); // 15 rain + 15 wind
  });

  it('marks route closed on fullClosure advisory and never recommends it', () => {
    const scored = scoreRoute({
      samplePoints: [{ lat: 31.5, lng: 74.3 }],
      weatherObservations: [{ status: 'ok' }],
      advisories: [
        {
          lat: 31.5,
          lng: 74.3,
          radiusM: 5000,
          severity: 'high',
          fullClosure: true,
          kind: 'closure',
          title: 'Road closed',
          sourceName: 'NHMP',
          sourceUrl: 'https://nhmp.gov.pk',
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
        },
      ],
    });
    expect(scored.closed).toBe(true);

    const ranked = rankRoutes(
      [
        { ...scored, index: 0, durationSec: 100, distanceMeters: 1000 },
        { index: 1, risk: 10, closed: false, weatherUnknown: false, durationSec: 200, distanceMeters: 2000 },
      ],
      'fastest'
    );
    expect(ranked[0].index).toBe(1);
    expect(ranked[0].recommended).toBe(true);
    expect(ranked[1].recommended).toBe(false);
  });
});
