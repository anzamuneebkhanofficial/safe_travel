'use client';

import { useState, useCallback } from 'react';

async function reverseGeocode(lat, lng) {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY;
  if (!key) return `Current location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  try {
    const res = await fetch(
      `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(key)}`
    );
    const json = await res.json();
    const first = json.results?.[0]?.formatted_address;
    return first || `Current location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  } catch {
    return `Current location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  }
}

function getPositionPromise(options) {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

export function useGeolocation() {
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState(null);

  const locate = useCallback(async () => {
    if (!navigator.geolocation) {
      const msg = 'Geolocation is not supported by your browser. Search or tap the map instead.';
      setError(msg);
      return null;
    }

    setLocating(true);
    setError(null);

    try {
      let pos;
      try {
        // Stage 1: High accuracy (best for phones)
        pos = await getPositionPromise({
          enableHighAccuracy: true,
          timeout: 4500,
          maximumAge: 60000,
        });
      } catch (firstErr) {
        if (firstErr.code === firstErr.PERMISSION_DENIED) throw firstErr;
        // Stage 2: Network/Wi-Fi fallback (reliable on laptops/desktops)
        pos = await getPositionPromise({
          enableHighAccuracy: false,
          timeout: 9000,
          maximumAge: 300000,
        });
      }

      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const label = await reverseGeocode(lat, lng);
      setLocating(false);
      return { label, point: { lat, lng }, accuracy: pos.coords.accuracy };
    } catch (err) {
      setLocating(false);
      if (err.code === 1) {
        setError('Location permission denied. Allow location in browser settings or pick on the map.');
      } else {
        setError('Could not detect location automatically on this device. Search or tap the map to set start.');
      }
      return null;
    }
  }, []);

  return { locate, locating, error, setError };
}
