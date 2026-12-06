'use client';

import { useState, useCallback } from 'react';
import { apiRequest } from '../services/apiClient';

async function reverseGeocode(lat, lng) {
  try {
    const res = await apiRequest(`/places/reverse?lat=${lat}&lng=${lng}`, {
      timeoutMs: 5000,
    });
    if (res?.label) return res.label;
  } catch {
    // Fallback below
  }
  return `Current location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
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
        pos = await getPositionPromise({
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 30000,
        });
      } catch (firstErr) {
        if (firstErr.code === 1) throw firstErr;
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
        setError('Could not detect location automatically. Search or tap the map to pick.');
      }
      return null;
    }
  }, []);

  return { locate, locating, error, setError };
}
