import { env } from '../../config/env.js';
import { getCache, setCache } from '../../services/cacheService.js';

const ONE_HOUR_MS = 60 * 60 * 1000;

export async function fetchPointConditions({ lat, lng, etaIso }) {
  const key = `cond:${lat.toFixed(2)},${lng.toFixed(2)}:${etaIso ? etaIso.slice(0, 13) : 'now'}`;
  const cached = getCache(key);
  if (cached) return cached;

  const nowIso = new Date().toISOString();

  if (!env.googleMapsServerKey) {
    const fallback = {
      status: 'unknown',
      provider: 'Google Weather & Air (key not configured)',
      observedAt: nowIso,
      fetchedAt: nowIso,
      expiresAt: new Date(Date.now() + ONE_HOUR_MS).toISOString(),
      freshness: 'stale',
    };
    setCache(key, fallback, ONE_HOUR_MS);
    return fallback;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const url = `https://weather.googleapis.com/v1/currentConditions:lookup?key=${encodeURIComponent(
      env.googleMapsServerKey
    )}&location.latitude=${lat}&location.longitude=${lng}`;

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      return { status: 'unknown', provider: 'Google Weather', fetchedAt: nowIso, freshness: 'stale' };
    }

    const data = await res.json();

    // Fetch Air Quality (US AQI) in parallel/best-effort
    let usAqi;
    try {
      const aqiCtrl = new AbortController();
      const aqiTimer = setTimeout(() => aqiCtrl.abort(), 2000);
      const aqiRes = await fetch(
        `https://airquality.googleapis.com/v1/currentConditions:lookup?key=${encodeURIComponent(env.googleMapsServerKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ location: { latitude: lat, longitude: lng } }),
          signal: aqiCtrl.signal,
        }
      );
      clearTimeout(aqiTimer);
      if (aqiRes.ok) {
        const aqiJson = await aqiRes.json();
        const uaqi = (aqiJson.indexes || []).find((i) => i.code === 'uaqi');
        if (typeof uaqi?.aqi === 'number') usAqi = uaqi.aqi;
      }
    } catch {
      // Graceful degradation: AQI remains undefined
    }

    const obs = {
      status: 'ok',
      provider: 'Google Weather & Air',
      observedAt: data.currentTime || nowIso,
      fetchedAt: nowIso,
      expiresAt: new Date(Date.now() + ONE_HOUR_MS).toISOString(),
      freshness: 'live',
      tempC: data.temperature?.degrees,
      feelsLikeC: data.feelsLikeTemperature?.degrees,
      visibilityMeters: data.visibility?.distance ? data.visibility.distance * 1000 : undefined,
      windKmh: data.wind?.speed?.value,
      thunderstormProb: data.thunderstormProbability,
      usAqi,
      rainLevel:
        data.precipitation?.probability?.percent >= 70
          ? 'heavy'
          : data.precipitation?.probability?.percent >= 35
          ? 'moderate'
          : null,
      moisture: (data.relativeHumidity || 0) > 70,
      isNight: data.isDaytime === false,
    };

    setCache(key, obs, ONE_HOUR_MS);
    return obs;
  } catch {
    return { status: 'unknown', provider: 'Google Weather', fetchedAt: nowIso, freshness: 'stale' };
  }
}
