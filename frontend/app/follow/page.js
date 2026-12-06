'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Pause,
  Play,
  Square,
  ExternalLink,
  Compass,
  Share2,
  AlertTriangle,
  PlayCircle,
  Volume2,
  VolumeX,
  Crosshair,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTripStore } from '../../stores/useTripStore';
import { apiRequest } from '../../services/apiClient';
import { Button, Card, StatPill } from '../../components/ui/Primitives';
import { SafeMap, decodePolyline } from '../../components/map/SafeMap';

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function speakAlert(text, muted) {
  if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.0;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech errors
  }
}

export default function FollowPage() {
  const router = useRouter();
  const {
    routesResult,
    selectedRouteIndex,
    origin,
    destination,
    stops,
    setLastCompletedTrip,
    resetTrip,
  } = useTripStore();

  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [followCamera, setFollowCamera] = useState(true);
  const [simIndex, setSimIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [position, setPosition] = useState(null);
  const [gpsProgress, setGpsProgress] = useState(0);
  const [shareUrl, setShareUrl] = useState(null);
  const offRouteCountRef = useRef(0);

  const route =
    routesResult?.routes?.find((r) => r.index === selectedRouteIndex) ||
    routesResult?.routes?.[0];

  const pathPoints = useMemo(() => {
    if (!route) return [];
    return route.polyline ? decodePolyline(route.polyline) : route.samplePoints || [];
  }, [route]);

  // Screen Wake Lock while riding/driving
  useEffect(() => {
    let wakeLock = null;
    if (!paused && 'wakeLock' in navigator) {
      navigator.wakeLock.request('screen').then((wl) => { wakeLock = wl; }).catch(() => {});
    }
    return () => {
      wakeLock?.release?.().catch(() => {});
    };
  }, [paused]);

  // Announce active safety warnings once on start
  useEffect(() => {
    if (route?.warnings?.length) {
      speakAlert(`Safe Travel notice: ${route.warnings[0].title}`, muted);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // High-accuracy real-time mobile GPS tracking
  useEffect(() => {
    if (paused || simulating || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const nextPos = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          heading: typeof pos.coords.heading === 'number' && !Number.isNaN(pos.coords.heading)
            ? pos.coords.heading
            : undefined,
        };
        setPosition(nextPos);

        // Update progress along polyline from closest point
        if (pathPoints.length > 1) {
          let bestIdx = 0;
          let bestDist = Infinity;
          pathPoints.forEach((p, idx) => {
            const d = haversineMeters(nextPos.lat, nextPos.lng, p.lat, p.lng);
            if (d < bestDist) {
              bestDist = d;
              bestIdx = idx;
            }
          });
          setGpsProgress(bestIdx / (pathPoints.length - 1));

          if (pos.coords.accuracy <= 60) {
            if (bestDist > 60) {
              offRouteCountRef.current += 1;
              if (offRouteCountRef.current >= 3) {
                offRouteCountRef.current = 0;
                speakAlert('Off route detected. Reroute available.', muted);
                router.push('/reroute');
              }
            } else {
              offRouteCountRef.current = 0;
            }
          }
        }

        // Advance turn instruction within 35m of step end
        const steps = route?.steps || [];
        const current = steps[stepIndex];
        if (current?.lat && current?.lng) {
          const distToStep = haversineMeters(nextPos.lat, nextPos.lng, current.lat, current.lng);
          if (distToStep <= 35 && stepIndex < steps.length - 1) {
            setStepIndex((i) => i + 1);
            speakAlert('Approaching next turn', muted);
          }
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [paused, simulating, route, stepIndex, pathPoints, muted, router]);

  // Laptop-friendly Drive Simulator
  useEffect(() => {
    if (!simulating || paused || pathPoints.length === 0) return;
    const interval = setInterval(() => {
      setSimIndex((prev) => {
        const next = Math.min(prev + Math.max(1, Math.floor(pathPoints.length / 25)), pathPoints.length - 1);
        setPosition(pathPoints[next]);
        setGpsProgress(next / Math.max(1, pathPoints.length - 1));
        if (route?.steps?.length) {
          const progress = next / Math.max(1, pathPoints.length - 1);
          setStepIndex(Math.min(Math.floor(progress * route.steps.length), route.steps.length - 1));
        }
        return next;
      });
    }, 1200);
    return () => clearInterval(interval);
  }, [simulating, paused, pathPoints, route]);

  async function handleShareTrip() {
    try {
      const res = await apiRequest('/shares', {
        method: 'POST',
        body: { destinationLabel: destination?.label || 'Destination', hours: 6 },
      });
      const url = `${window.location.origin}/share/${res.viewToken}`;
      setShareUrl(url);
      if (position) {
        await apiRequest(`/shares/${res.viewToken}`, {
          method: 'PATCH',
          headers: { 'x-share-owner-token': res.ownerToken },
          body: { lat: position.lat, lng: position.lng },
        }).catch(() => {});
      }
      await navigator.clipboard?.writeText(url);
      toast.success('Live share link copied to clipboard!');
    } catch (err) {
      toast.error(err.message || 'Could not create share link.');
    }
  }

  function handleArrive() {
    speakAlert('You have arrived at your destination.', muted);
    setLastCompletedTrip({
      destinationLabel: destination?.label || 'Destination reached',
      distanceMeters: route?.distanceMeters || 0,
      durationSec: route?.durationSec || 0,
      stopsCount: stops.length,
      warningsCount: route?.warnings?.length || 0,
    });
    resetTrip();
    router.push('/arrived');
  }

  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    origin?.point?.lat ? `${origin.point.lat},${origin.point.lng}` : origin?.label || ''
  )}&destination=${encodeURIComponent(
    destination?.point?.lat
      ? `${destination.point.lat},${destination.point.lng}`
      : destination?.label || ''
  )}`;

  const steps = route?.steps || [];
  const currentStep = steps[stepIndex]?.instruction || 'Follow the highlighted route';
  const remainingMin = route ? Math.max(0, Math.round((route.durationSec * (1 - gpsProgress)) / 60)) : null;
  const remainingKm = route ? Math.max(0, (route.distanceMeters * (1 - gpsProgress)) / 1000).toFixed(1) : null;

  const endMarkers = [
    destination?.point?.lat ? { lat: destination.point.lat, lng: destination.point.lng, color: '#FBBF24', label: 'Destination' } : null,
  ].filter(Boolean);

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-4 space-y-3">
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-[#E6F1FF]">Following route</h1>
          <p className="text-xs text-[#8892B0] truncate">{route?.summary || 'Active journey'}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute voice alerts' : 'Mute voice alerts'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#8892B0]" /> : <Volume2 className="w-4 h-4 text-[#64FFDA]" />}
          </Button>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-3.5 rounded-full bg-[#172A45] text-[#64FFDA] border border-[#64FFDA]/30 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            Google Maps <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      <Card className="border-[#64FFDA]/40 flex items-center gap-3 py-3">
        <Compass className="w-6 h-6 text-[#64FFDA] shrink-0" />
        <div className="min-w-0">
          <div className="text-[11px] text-[#8892B0]">
            Step {stepIndex + 1} of {Math.max(1, steps.length)}
          </div>
          <div className="text-sm font-bold text-[#E6F1FF] leading-snug">{currentStep}</div>
        </div>
      </Card>

      <div className="relative">
        <SafeMap
          className="h-[42dvh] min-h-[260px] w-full"
          routes={route ? [route] : []}
          selectedIndex={route?.index ?? 0}
          markers={endMarkers}
          vehiclePos={position || pathPoints[0] || origin?.point}
          navigationMode
          followCamera={followCamera}
          onUserPan={() => setFollowCamera(false)}
        />
        {!followCamera && (
          <button
            type="button"
            onClick={() => setFollowCamera(true)}
            className="absolute bottom-3 right-3 min-h-[40px] px-3 rounded-full bg-[#0A192F]/90 text-[#64FFDA] border border-[#64FFDA]/40 text-xs font-semibold inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <Crosshair className="w-4 h-4" /> Recenter
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <StatPill label="ETA" value={remainingMin !== null ? `${remainingMin} min` : '—'} />
        <StatPill label="Remaining" value={remainingKm !== null ? `${remainingKm} km` : '—'} />
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant={simulating ? 'primary' : 'secondary'}
          className="flex-1 whitespace-nowrap px-3"
          onClick={() => {
            setSimulating((s) => !s);
            setFollowCamera(true);
          }}
        >
          <PlayCircle className="w-4 h-4 shrink-0" />
          <span>{simulating ? 'Simulating' : 'Simulate'}</span>
        </Button>
        <Button variant="secondary" className="flex-1 whitespace-nowrap px-3" onClick={handleShareTrip}>
          <Share2 className="w-4 h-4 text-[#64FFDA] shrink-0" />
          <span>Share</span>
        </Button>
        <Link href="/report">
          <Button variant="secondary" aria-label="Report hazard">
            <AlertTriangle className="w-4 h-4 text-amber-300" />
          </Button>
        </Link>
      </div>

      {shareUrl && (
        <Card className="text-xs text-[#64FFDA] break-all">
          Live link copied: {shareUrl}
        </Card>
      )}

      <div className="flex gap-2.5">
        <Button variant="secondary" className="flex-1 min-h-[48px]" onClick={() => setPaused((p) => !p)}>
          {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          {paused ? 'Resume' : 'Pause'}
        </Button>
        <Button className="flex-1 min-h-[48px]" onClick={handleArrive}>
          <Square className="w-4 h-4" />
          End &amp; Arrive
        </Button>
      </div>
    </main>
  );
}
