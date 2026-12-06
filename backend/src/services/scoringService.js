export function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function scoreWeatherPoint(obs, consider = {}) {
  const groups = {};
  const warnings = [];

  if (!obs || obs.status === 'unknown') {
    return { groups, warnings, missing: true };
  }

  // Fog
  if (consider.fog !== false && typeof obs.visibilityMeters === 'number') {
    if (obs.visibilityMeters < 200) {
      groups.fog = 40;
      warnings.push({ kind: 'fog', severity: 'high', title: 'Dense fog (< 200 m)', tip: 'Consider delaying departure; use low-beam fog lights.' });
    } else if (obs.visibilityMeters < 1000) {
      groups.fog = 20;
      warnings.push({ kind: 'fog', severity: 'medium', title: 'Moderate fog (< 1 km)', tip: 'Reduce speed and use low-beam lights.' });
    } else if (obs.visibilityMeters < 4000) {
      groups.fog = 5;
      warnings.push({ kind: 'fog', severity: 'low', title: 'Light haze/fog (< 4 km)', tip: 'Stay alert for sudden visibility drops.' });
    }
  }

  // Snow / Ice
  if (consider.snow !== false) {
    if (obs.snowForecast) {
      groups.snow = 30;
      warnings.push({ kind: 'snow', severity: 'high', title: 'Snow forecast', tip: 'Check hill-road advisories and carry chains if needed.' });
    } else if (typeof obs.tempC === 'number' && obs.tempC <= 0 && obs.moisture) {
      groups.snow = 20;
      warnings.push({ kind: 'ice', severity: 'medium', title: 'Possible black ice (<= 0 °C)', tip: 'Avoid sudden braking on bridges and shaded roads.' });
    }
  }

  // Rain
  if (consider.rain !== false && obs.rainLevel) {
    if (obs.rainLevel === 'heavy') {
      groups.rain = 25;
      warnings.push({ kind: 'rain', severity: 'high', title: 'Heavy rain', tip: 'Avoid low-lying crossings and check flood notices.' });
    } else if (obs.rainLevel === 'moderate') {
      groups.rain = 10;
      warnings.push({ kind: 'rain', severity: 'medium', title: 'Moderate rain', tip: 'Increase following distance.' });
    }
  }

  // Storm
  if (consider.rain !== false && typeof obs.thunderstormProb === 'number' && obs.thunderstormProb >= 60) {
    groups.storm = 15;
    warnings.push({ kind: 'storm', severity: 'medium', title: `Thunderstorm (${obs.thunderstormProb}%)`, tip: 'Consider waiting until storm passes.' });
  }

  // Heat
  if (consider.heat !== false && typeof obs.feelsLikeC === 'number') {
    if (obs.feelsLikeC >= 45) {
      groups.heat = 15;
      warnings.push({ kind: 'heat', severity: 'high', title: `Extreme heat (${obs.feelsLikeC} °C)`, tip: 'Carry extra water, check tyres, and take breaks.' });
    } else if (obs.feelsLikeC >= 40) {
      groups.heat = 5;
      warnings.push({ kind: 'heat', severity: 'low', title: `High heat (${obs.feelsLikeC} °C)`, tip: 'Stay hydrated and monitor engine temperature.' });
    }
  }

  // Wind
  if (consider.wind !== false && typeof obs.windKmh === 'number' && obs.windKmh >= 60) {
    groups.wind = 10;
    warnings.push({ kind: 'wind', severity: 'medium', title: `High wind (${obs.windKmh} km/h)`, tip: 'Caution for motorcycles and high-profile vehicles.' });
  }

  // Smog / Air Quality
  if (consider.smog !== false && typeof obs.usAqi === 'number') {
    if (obs.usAqi > 200) {
      groups.smog = 10;
      warnings.push({ kind: 'smog', severity: 'medium', title: `Very unhealthy air (AQI ${obs.usAqi})`, tip: 'Keep windows closed and use recirculation.' });
    } else if (obs.usAqi > 150) {
      groups.smog = 5;
      warnings.push({ kind: 'smog', severity: 'low', title: `Unhealthy air (AQI ${obs.usAqi})`, tip: 'Sensitive travellers should wear a mask.' });
    }
  }

  // Night
  if (consider.night !== false && obs.isNight) {
    groups.night = 5;
    warnings.push({ kind: 'night', severity: 'low', title: 'Night driving', tip: 'Take regular rest breaks and watch for unlit hazards.' });
  }

  return { groups, warnings, missing: false };
}

export function scoreRoute({
  samplePoints,
  weatherObservations,
  advisories = [],
  vehicle = 'car',
  consider = {},
}) {
  const maxGroups = {};
  const allWarnings = [];
  let missingCount = 0;
  let closed = false;

  samplePoints.forEach((pt, idx) => {
    const obs = weatherObservations[idx];
    const { groups, warnings, missing } = scoreWeatherPoint(obs, consider);
    if (missing) missingCount += 1;

    for (const [k, v] of Object.entries(groups)) {
      maxGroups[k] = Math.max(maxGroups[k] || 0, v);
    }
    allWarnings.push(...warnings);

    // Match advisories near this sample point
    if (consider.advisories !== false) {
      for (const adv of advisories) {
        const dist = haversineMeters(pt.lat, pt.lng, adv.lat, adv.lng);
        if (dist <= (adv.radiusM || 5000)) {
          if (adv.fullClosure) {
            closed = true;
          }
          const pts = adv.severity === 'high' ? 30 : adv.severity === 'medium' ? 15 : 5;
          maxGroups.advisory = Math.max(maxGroups.advisory || 0, pts);
          allWarnings.push({
            kind: adv.kind,
            severity: adv.severity,
            title: adv.title,
            source: adv.sourceName,
            sourceUrl: adv.sourceUrl,
            expiresAt: adv.expiresAt,
            fullClosure: adv.fullClosure,
          });
        }
      }
    }
  });

  // Motorcycle 1.5x multiplier on rain, wind, heat, smog
  if (vehicle === 'motorcycle') {
    for (const key of ['rain', 'wind', 'heat', 'smog']) {
      if (maxGroups[key]) {
        maxGroups[key] = Math.round(maxGroups[key] * 1.5);
      }
    }
  }

  const totalRisk = Math.min(
    100,
    Object.values(maxGroups).reduce((sum, v) => sum + v, 0)
  );

  const weatherUnknown =
    samplePoints.length > 0 && missingCount / samplePoints.length > 0.3;

  // Deduplicate warnings by title
  const uniqueWarnings = Array.from(
    new Map(allWarnings.map((w) => [w.title, w])).values()
  );

  return {
    risk: totalRisk,
    closed,
    weatherUnknown,
    warnings: uniqueWarnings,
    reasons: uniqueWarnings.map((w) => w.title),
  };
}

export function rankRoutes(routes, mode = 'balanced') {
  const openRoutes = routes.filter((r) => !r.closed);
  const closedRoutes = routes.filter((r) => r.closed);

  if (openRoutes.length === 0) {
    return routes.map((r, i) => ({ ...r, recommended: i === 0 && !r.closed }));
  }

  const times = openRoutes.map((r) => r.durationSec);
  const dists = openRoutes.map((r) => r.distanceMeters);
  const risks = openRoutes.map((r) => r.risk);

  const minT = Math.min(...times);
  const maxT = Math.max(...times);
  const minD = Math.min(...dists);
  const maxD = Math.max(...dists);
  const minR = Math.min(...risks);
  const maxR = Math.max(...risks);

  const scale = (val, min, max) => (max === min ? 0 : (val - min) / (max - min));

  const sorted = [...openRoutes].sort((a, b) => {
    if (mode === 'fastest') return a.durationSec - b.durationSec;
    if (mode === 'shortest') return a.distanceMeters - b.distanceMeters;
    if (mode === 'safest') {
      if (a.weatherUnknown !== b.weatherUnknown) return a.weatherUnknown ? 1 : -1;
      if (a.risk !== b.risk) return a.risk - b.risk;
      return a.durationSec - b.durationSec;
    }
    // balanced: 0.4 * time + 0.4 * risk + 0.2 * distance
    const scoreA =
      0.4 * scale(a.durationSec, minT, maxT) +
      0.4 * scale(a.risk, minR, maxR) +
      0.2 * scale(a.distanceMeters, minD, maxD);
    const scoreB =
      0.4 * scale(b.durationSec, minT, maxT) +
      0.4 * scale(b.risk, minR, maxR) +
      0.2 * scale(b.distanceMeters, minD, maxD);
    return scoreA - scoreB;
  });

  const rankedOpen = sorted.map((r, idx) => ({
    ...r,
    recommended: idx === 0,
  }));

  return [...rankedOpen, ...closedRoutes.map((r) => ({ ...r, recommended: false }))];
}
