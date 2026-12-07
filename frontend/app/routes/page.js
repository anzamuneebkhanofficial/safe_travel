'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ShieldAlert,
  Route as RouteIcon,
  CheckCircle2,
  Compass,
  CloudSun,
  Bookmark,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTripStore } from '../../stores/useTripStore';
import { apiRequest } from '../../services/apiClient';
import { Button, Card, Chip, StatPill, WarningBanner } from '../../components/ui/Primitives';
import { SafeMap } from '../../components/map/SafeMap';

function formatDuration(sec) {
  const mins = Math.round(sec / 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function formatDistance(meters) {
  return `${(meters / 1000).toFixed(1)} km`;
}

export default function RoutesPage() {
  const router = useRouter();
  const {
    routesResult,
    mode,
    setMode,
    selectedRouteIndex,
    setSelectedRouteIndex,
    origin,
    destination,
    stops,
    vehicle,
  } = useTripStore();

  const routes = routesResult?.routes || [];

  const rankedRoutes = useMemo(() => {
    const open = routes.filter((r) => !r.closed);
    const closed = routes.filter((r) => r.closed);
    const sorted = [...open].sort((a, b) => {
      if (mode === 'fastest') return a.durationSec - b.durationSec;
      if (mode === 'shortest') return a.distanceMeters - b.distanceMeters;
      if (mode === 'safest') {
        if (a.weatherUnknown !== b.weatherUnknown) return a.weatherUnknown ? 1 : -1;
        return a.risk - b.risk || a.durationSec - b.durationSec;
      }
      return a.risk * 100 + a.durationSec - (b.risk * 100 + b.durationSec);
    });
    return [...sorted, ...closed];
  }, [routes, mode]);

  async function handleSaveTrip() {
    if (!origin?.point || !destination?.point) return;
    try {
      const payload = {
        title: `${origin.label} → ${destination.label}`.slice(0, 120),
        vehicle,
        stops: [
          {
            label: origin.label,
            ownLat: origin.point.lat,
            ownLng: origin.point.lng,
            placeId: origin.point.placeId,
            stayMin: 0,
          },
          ...stops.map((s) => ({
            label: s.label,
            ownLat: s.point?.lat,
            ownLng: s.point?.lng,
            placeId: s.point?.placeId,
            stayMin: s.stayMin,
            isOptional: s.optional,
          })),
          {
            label: destination.label,
            ownLat: destination.point.lat,
            ownLng: destination.point.lng,
            placeId: destination.point.placeId,
            stayMin: 0,
          },
        ],
      };
      const res = await apiRequest('/trips', { method: 'POST', body: payload });
      const saved = JSON.parse(localStorage.getItem('safe-travel-saved-trips') || '[]');
      saved.unshift({ id: res.id, token: res.token, title: payload.title, expiresAt: res.expiresAt });
      localStorage.setItem('safe-travel-saved-trips', JSON.stringify(saved.slice(0, 20)));
      toast.success('Trip saved to PostgreSQL! View it in Trips.');
    } catch (err) {
      toast.error(err.message || 'Could not save trip.');
    }
  }

  if (!routesResult) {
    return (
      <main className="min-h-dvh max-w-2xl mx-auto px-4 py-10 space-y-4 text-center">
        <h1 className="text-xl font-bold text-[#E6F1FF]">No routes loaded</h1>
        <p className="text-sm text-[#8892B0]">Plan a journey first to compare routes and conditions.</p>
        <Link href="/plan">
          <Button>Go to Plan</Button>
        </Link>
      </main>
    );
  }

  const activeRoute =
    rankedRoutes.find((r) => (r.index ?? 0) === selectedRouteIndex) || rankedRoutes[0];

  const startCoord = activeRoute?.startLocation || (origin?.point?.lat ? origin.point : null);
  const endCoord = activeRoute?.endLocation || (destination?.point?.lat ? destination.point : null);

  const markers = [
    startCoord ? { lat: startCoord.lat, lng: startCoord.lng, color: '#64FFDA', badge: 'A', label: origin?.label } : null,
    ...stops.map((s, i) => (s.point?.lat ? { lat: s.point.lat, lng: s.point.lng, color: '#E6F1FF', badge: String(i + 1), label: s.label } : null)),
    endCoord ? { lat: endCoord.lat, lng: endCoord.lng, color: '#FBBF24', badge: 'B', label: destination?.label } : null,
  ].filter(Boolean);

  return (
    <main className="min-h-dvh max-w-5xl mx-auto px-4 py-6 lg:grid lg:grid-cols-12 lg:gap-6 space-y-5 lg:space-y-0">
      <div className="lg:col-span-6 space-y-4">
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <Button variant="secondary" onClick={() => router.push('/plan')} aria-label="Back to plan">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-[#E6F1FF]">Compare routes</h1>
              <p className="text-xs text-[#8892B0] truncate">
                {origin?.label} → {destination?.label}
              </p>
            </div>
          </div>
          <Button variant="secondary" onClick={handleSaveTrip} aria-label="Save trip">
            <Bookmark className="w-4 h-4 text-[#64FFDA]" /> Save
          </Button>
        </header>

        <SafeMap
          className="h-64 lg:h-[460px] w-full"
          routes={rankedRoutes}
          selectedIndex={selectedRouteIndex}
          markers={markers}
        />

        <div className="flex gap-2">
          <Link href="/places?along=1" className="flex-1">
            <Button variant="secondary" className="w-full">
              <Compass className="w-4 h-4 text-[#64FFDA]" /> Find along route
            </Button>
          </Link>
          <Link href="/conditions" className="flex-1">
            <Button variant="secondary" className="w-full">
              <CloudSun className="w-4 h-4 text-[#64FFDA]" /> Conditions
            </Button>
          </Link>
        </div>
      </div>

      <div className="lg:col-span-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          {['balanced', 'safest', 'fastest', 'shortest'].map((m) => (
            <Chip key={m} active={mode === m} onClick={() => setMode(m)}>
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </Chip>
          ))}
        </div>

        <div className="space-y-3">
          {rankedRoutes.map((route, idx) => {
            const isSelected = (route.index ?? idx) === selectedRouteIndex;
            return (
              <Card
                key={route.index ?? idx}
                onClick={() => setSelectedRouteIndex(route.index ?? idx)}
                className={`space-y-3 cursor-pointer transition-colors ${
                  isSelected ? 'border-[#64FFDA]' : 'hover:border-[#8892B0]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      {idx === 0 && !route.closed && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#64FFDA]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Recommended
                        </span>
                      )}
                      {route.closed && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-300">
                          <ShieldAlert className="w-3.5 h-3.5" /> Closed
                        </span>
                      )}
                      {route.weatherUnknown && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200">
                          Weather unknown
                        </span>
                      )}
                    </div>
                    <h2 className="text-base font-bold text-[#E6F1FF] mt-1">{route.summary}</h2>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-bold text-[#64FFDA]">
                      {formatDuration(route.durationSec)}
                    </div>
                    <div className="text-xs text-[#8892B0]">{formatDistance(route.distanceMeters)}</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[#8892B0]">
                  <span className="px-2.5 py-1 rounded-full bg-[#0A192F]/80 text-[#E6F1FF]">
                    Risk {route.risk}/100
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#0A192F]/80">
                    {route.delaySec > 60 ? `+${Math.round(route.delaySec / 60)}m delay` : 'No delay'}
                  </span>
                  {route.warnings?.[0] && (
                    <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-200 truncate max-w-full">
                      {route.warnings[0].title}
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedRouteIndex(route.index ?? idx);
                      router.push(`/routes/${route.index ?? idx}`);
                    }}
                  >
                    Details
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedRouteIndex(route.index ?? idx);
                      router.push('/follow');
                    }}
                  >
                    <RouteIcon className="w-4 h-4" />
                    Start
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </main>
  );
}
