'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { apiRequest } from '../services/apiClient';
import { decodePolyline } from '../components/map/SafeMap';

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

function computeBearing(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function speakAlert(text, muted) {
  if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.0;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors
  }
}

export function useNavigationEngine({
  route,
  destination,
  stops,
  vehicle,
  mode,
  avoid,
  consider,
  paused,
  simulating,
  muted,
  onRerouted,
}) {
  const [position, setPosition] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [gpsProgress, setGpsProgress] = useState(0);
  const [rerouting, setRerouting] = useState(false);

  const lastPosRef = useRef(null);
  const lastHeadingRef = useRef(0);
  const offRouteCountRef = useRef(0);
  const lastRerouteAtRef = useRef(0);
  const rerouteAbortRef = useRef(null);
  const simIndexRef = useRef(0);

  const pathPoints = route?.polyline
    ? decodePolyline(route.polyline)
    : route?.samplePoints || [];

  // Initialize starting position & heading when route loads
  useEffect(() => {
    if (pathPoints.length >= 2 && !position) {
      const h = computeBearing(
        pathPoints[0].lat,
        pathPoints[0].lng,
        pathPoints[1].lat,
        pathPoints[1].lng
      );
      lastHeadingRef.current = h;
      setPosition({ lat: pathPoints[0].lat, lng: pathPoints[0].lng, heading: h });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route?.polyline]);

  // Real-time mobile GPS tracking + road snapping + step progression + in-place rerouting
  useEffect(() => {
    if (paused || simulating || !navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude: lat, longitude: lng, accuracy, heading, speed } = pos.coords;

        // Discard very coarse fixes once we already have a position
        if (lastPosRef.current && accuracy > 120) return;

        // Compute stable heading (never drops to undefined on slow/stop)
        let resolvedHeading = lastHeadingRef.current;
        if (
          typeof heading === 'number' &&
          !Number.isNaN(heading) &&
          (typeof speed !== 'number' || speed > 1.2)
        ) {
          resolvedHeading = heading;
        } else if (lastPosRef.current) {
          const moved = haversineMeters(
            lastPosRef.current.lat,
            lastPosRef.current.lng,
            lat,
            lng
          );
          if (moved >= 4) {
            resolvedHeading = computeBearing(
              lastPosRef.current.lat,
              lastPosRef.current.lng,
              lat,
              lng
            );
          }
        }
        lastHeadingRef.current = resolvedHeading;
        lastPosRef.current = { lat, lng };

        // Snap to route polyline when within 25m
        let displayLat = lat;
        let displayLng = lng;

        if (pathPoints.length > 1) {
          let bestIdx = 0;
          let bestDist = Infinity;
          for (let i = 0; i < pathPoints.length; i++) {
            const d = haversineMeters(lat, lng, pathPoints[i].lat, pathPoints[i].lng);
            if (d < bestDist) {
              bestDist = d;
              bestIdx = i;
            }
          }

          if (bestDist <= 25) {
            displayLat = pathPoints[bestIdx].lat;
            displayLng = pathPoints[bestIdx].lng;
          }

          setGpsProgress(bestIdx / (pathPoints.length - 1));

          // Off-route detection (> 50m for 3 consecutive valid fixes, 15s cooldown)
          if (accuracy <= 80 && destination?.point) {
            if (bestDist > 50) {
              offRouteCountRef.current += 1;
              const now = Date.now();
              if (
                offRouteCountRef.current >= 3 &&
                !rerouting &&
                now - lastRerouteAtRef.current > 15000
              ) {
                offRouteCountRef.current = 0;
                lastRerouteAtRef.current = now;
                setRerouting(true);
                speakAlert('Off route. Recalculating.', muted);
                toast.info('Off route detected — recalculating…');

                rerouteAbortRef.current?.abort();
                rerouteAbortRef.current = new AbortController();

                apiRequest('/routes', {
                  method: 'POST',
                  signal: rerouteAbortRef.current.signal,
                  timeoutMs: 15000,
                  body: {
                    origin: { lat, lng },
                    destination: destination.point,
                    stops: (stops || []).map((s) => ({
                      point: s.point,
                      stayMin: s.stayMin,
                      optional: s.optional,
                    })),
                    vehicle,
                    departureTime: 'now',
                    mode,
                    avoid,
                    consider,
                  },
                })
                  .then((data) => {
                    onRerouted(data, { lat, lng });
                    setStepIndex(0);
                    setGpsProgress(0);
                    toast.success('Route updated!');
                  })
                  .catch((err) => {
                    if (err.name !== 'AbortError') {
                      toast.error('Reroute failed. Keeping current route.');
                    }
                  })
                  .finally(() => {
                    setRerouting(false);
                  });
              }
            } else {
              offRouteCountRef.current = 0;
            }
          }
        }

        setPosition({ lat: displayLat, lng: displayLng, heading: resolvedHeading });

        // Step advancement using step endLocation (or next step startLocation)
        const steps = route?.steps || [];
        const currentStep = steps[stepIndex];
        const targetLat = currentStep?.endLat ?? steps[stepIndex + 1]?.lat;
        const targetLng = currentStep?.endLng ?? steps[stepIndex + 1]?.lng;
        if (typeof targetLat === 'number' && typeof targetLng === 'number') {
          const distToTurn = haversineMeters(lat, lng, targetLat, targetLng);
          if (distToTurn <= 35 && stepIndex < steps.length - 1) {
            const nextIdx = stepIndex + 1;
            setStepIndex(nextIdx);
            speakAlert(steps[nextIdx]?.instruction || 'Next turn ahead', muted);
          }
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 1500, timeout: 10000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
      rerouteAbortRef.current?.abort();
    };
  }, [
    paused,
    simulating,
    route,
    stepIndex,
    pathPoints,
    destination,
    stops,
    vehicle,
    mode,
    avoid,
    consider,
    muted,
    rerouting,
    onRerouted,
  ]);

  // Laptop-friendly Drive Simulator with realistic heading
  useEffect(() => {
    if (!simulating || paused || pathPoints.length < 2) return;
    const interval = setInterval(() => {
      const prev = simIndexRef.current;
      const next = Math.min(
        prev + Math.max(1, Math.floor(pathPoints.length / 30)),
        pathPoints.length - 1
      );
      simIndexRef.current = next;

      const p1 = pathPoints[Math.max(0, next - 1)];
      const p2 = pathPoints[next];
      const h =
        p1.lat !== p2.lat || p1.lng !== p2.lng
          ? computeBearing(p1.lat, p1.lng, p2.lat, p2.lng)
          : lastHeadingRef.current;
      lastHeadingRef.current = h;

      setPosition({ lat: p2.lat, lng: p2.lng, heading: h });
      const progress = next / (pathPoints.length - 1);
      setGpsProgress(progress);

      if (route?.steps?.length) {
        setStepIndex(Math.min(Math.floor(progress * route.steps.length), route.steps.length - 1));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [simulating, paused, pathPoints, route]);

  return { position, stepIndex, gpsProgress, rerouting };
}
