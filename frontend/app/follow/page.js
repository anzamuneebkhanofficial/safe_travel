'use client';

import { useCallback, useEffect, useState } from 'react';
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
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTripStore } from '../../stores/useTripStore';
import { useNavigationEngine, speakAlert } from '../../hooks/useNavigationEngine';
import { apiRequest } from '../../services/apiClient';
import { Button, Card, StatPill } from '../../components/ui/Primitives';
import { SafeMap } from '../../components/map/SafeMap';

export default function FollowPage() {
  const router = useRouter();
  const {
    routesResult,
    selectedRouteIndex,
    origin,
    destination,
    stops,
    vehicle,
    mode,
    avoid,
    consider,
    setOrigin,
    setRoutesResult,
    setLastCompletedTrip,
    resetTrip,
  } = useTripStore();

  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [followCamera, setFollowCamera] = useState(true);
  const [headingUp, setHeadingUp] = useState(true);
  const [shareUrl, setShareUrl] = useState(null);

  const route =
    routesResult?.routes?.find((r) => r.index === selectedRouteIndex) ||
    routesResult?.routes?.[0];

  const handleRerouted = useCallback(
    (data, liveCoords) => {
      setOrigin({ label: 'Current location', point: liveCoords, source: 'gps' });
      setRoutesResult(data);
    },
    [setOrigin, setRoutesResult]
  );

  const { position, stepIndex, gpsProgress, rerouting } = useNavigationEngine({
    route,
    originSource: origin?.source || 'manual',
    destination,
    stops,
    vehicle,
    mode,
    avoid,
    consider,
    paused,
    simulating,
    muted,
    onRerouted: handleRerouted,
  });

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

  const startLatLng = route?.startLocation || (origin?.point?.lat ? origin.point : null);
  const endLatLng = route?.endLocation || (destination?.point?.lat ? destination.point : null);

  const endMarkers = [
    origin?.source === 'manual' && startLatLng
      ? { lat: startLatLng.lat, lng: startLatLng.lng, color: '#64FFDA', badge: 'A', label: origin.label }
      : null,
    ...stops.map((s, idx) =>
      s.point?.lat ? { lat: s.point.lat, lng: s.point.lng, color: '#E6F1FF', badge: String(idx + 1) } : null
    ),
    endLatLng
      ? { lat: endLatLng.lat, lng: endLatLng.lng, color: '#FBBF24', badge: 'B', label: destination?.label }
      : null,
  ].filter(Boolean);

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-4 space-y-3">
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-[#E6F1FF]">
            {rerouting ? 'Recalculating route…' : 'Following route'}
          </h1>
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
        {rerouting ? (
          <RefreshCw className="w-6 h-6 text-[#64FFDA] shrink-0 animate-spin" />
        ) : (
          <Compass className="w-6 h-6 text-[#64FFDA] shrink-0" />
        )}
        <div className="min-w-0">
          <div className="text-[11px] text-[#8892B0]">
            Step {stepIndex + 1} of {Math.max(1, steps.length)}
          </div>
          <div className="text-sm font-bold text-[#E6F1FF] leading-snug">{currentStep}</div>
        </div>
      </Card>

      <div className="relative">
        <SafeMap
          className="h-[44dvh] min-h-[280px] w-full"
          routes={route ? [route] : []}
          selectedIndex={route?.index ?? 0}
          markers={endMarkers}
          vehicle={vehicle}
          vehiclePos={position || origin?.point}
          navigationMode
          followCamera={followCamera}
          headingUp={headingUp}
          onUserPan={() => setFollowCamera(false)}
        />
        <div className="absolute bottom-3 right-3 flex gap-2">
          <button
            type="button"
            onClick={() => setHeadingUp((h) => !h)}
            className="min-h-[40px] px-3 rounded-full bg-[#0A192F]/90 text-[#E6F1FF] border border-[#8892B0]/30 text-xs font-semibold shadow-lg cursor-pointer"
          >
            {headingUp ? 'Heading-up' : 'North-up'}
          </button>
          {!followCamera && (
            <button
              type="button"
              onClick={() => setFollowCamera(true)}
              className="min-h-[40px] px-3 rounded-full bg-[#0A192F]/90 text-[#64FFDA] border border-[#64FFDA]/40 text-xs font-semibold inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
            >
              <Crosshair className="w-4 h-4" /> Recenter
            </button>
          )}
        </div>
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
