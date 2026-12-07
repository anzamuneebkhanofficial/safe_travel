'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  MapPin,
  Navigation,
  Plus,
  Trash2,
  SlidersHorizontal,
  Car,
  Bike,
  Footprints,
  ArrowUpDown,
  Info,
  ArrowRight,
  AlertTriangle,
  Clock,
  Settings,
  ListOrdered,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTripStore } from '../../stores/useTripStore';
import { useGeolocation } from '../../hooks/useGeolocation';
import { apiRequest } from '../../services/apiClient';
import { Button, Card, Chip, WarningBanner } from '../../components/ui/Primitives';
import { SafeMap } from '../../components/map/SafeMap';

const MODES = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'safest', label: 'Safest' },
  { id: 'fastest', label: 'Fastest' },
  { id: 'shortest', label: 'Shortest' },
];

export default function PlanPage() {
  const router = useRouter();
  const {
    origin,
    destination,
    stops,
    vehicle,
    mode,
    avoid,
    consider,
    setOrigin,
    setDestination,
    swapEndpoints,
    setVehicle,
    setMode,
    removeStop,
    setRoutesResult,
  } = useTripStore();

  const { locate, locating, error: locationError } = useGeolocation();

  const advisoriesQuery = useQuery({
    queryKey: ['advisories', 'PK'],
    queryFn: () => apiRequest('/advisories?country=PK'),
  });

  const routesMutation = useMutation({
    mutationFn: (payload) =>
      apiRequest('/routes', {
        method: 'POST',
        body: payload,
        timeoutMs: 25000,
      }),
    onSuccess: (data) => {
      setRoutesResult(data);
      router.push('/routes');
    },
    onError: (err) => {
      toast.error(err.message || 'Could not compute routes.');
    },
  });

  async function handleUseCurrentLocation(target = 'origin') {
    const result = await locate();
    if (result) {
      if (target === 'destination') {
        setDestination({ label: result.label, point: result.point, source: 'gps' });
        toast.success('Current location set as destination!');
      } else {
        setOrigin({ label: result.label, point: result.point, source: 'gps' });
        toast.success('Current location set as start!');
      }
    }
  }

  function handleCompareRoutes() {
    if (!origin?.point || !destination?.point) {
      toast.error('Please select both a start point and a destination.');
      return;
    }
    routesMutation.mutate({
      origin: origin.point,
      destination: destination.point,
      stops: stops.map((s) => ({
        point: s.point,
        stayMin: s.stayMin,
        optional: s.optional,
      })),
      vehicle,
      departureTime: 'now',
      mode,
      avoid,
      consider,
    });
  }

  const advisories = advisoriesQuery.data?.advisories || [];
  const markers = [
    origin?.point?.lat ? { lat: origin.point.lat, lng: origin.point.lng, color: '#64FFDA' } : null,
    ...stops.map((s) => (s.point?.lat ? { lat: s.point.lat, lng: s.point.lng, color: '#E6F1FF' } : null)),
    destination?.point?.lat ? { lat: destination.point.lat, lng: destination.point.lng, color: '#FBBF24' } : null,
  ].filter(Boolean);

  return (
    <main className="min-h-dvh max-w-5xl mx-auto px-4 py-6 lg:grid lg:grid-cols-12 lg:gap-6 space-y-5 lg:space-y-0">
      <div className="lg:col-span-6 space-y-4">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#E6F1FF]">Plan journey</h1>
            <p className="text-xs text-[#8892B0]">Up to 10 stops • Pakistan</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/preferences"
              aria-label="Preferences"
              className="min-h-[44px] min-w-[44px] rounded-full bg-[#172A45] flex items-center justify-center text-[#E6F1FF] border border-[#8892B0]/20 hover:border-[#64FFDA]/50"
            >
              <SlidersHorizontal className="w-5 h-5" />
            </Link>
            <Link
              href="/settings"
              aria-label="Settings"
              className="min-h-[44px] min-w-[44px] rounded-full bg-[#172A45] flex items-center justify-center text-[#E6F1FF] border border-[#8892B0]/20 hover:border-[#64FFDA]/50"
            >
              <Settings className="w-5 h-5" />
            </Link>
            <Link
              href="/about"
              aria-label="About data and limits"
              className="min-h-[44px] min-w-[44px] rounded-full bg-[#172A45] flex items-center justify-center text-[#E6F1FF] border border-[#8892B0]/20 hover:border-[#64FFDA]/50"
            >
              <Info className="w-5 h-5" />
            </Link>
          </div>
        </header>

        <SafeMap className="h-52 lg:h-[420px] w-full" markers={markers} />
      </div>

      <div className="lg:col-span-6 space-y-4">
        {advisories.length > 0 && (
          <WarningBanner
            severity={advisories[0].severity}
            title={advisories[0].title}
            source={advisories[0].sourceName}
            age="Active advisory"
          />
        )}

        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/search?target=origin"
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0A192F] border border-[#8892B0]/25 flex items-center gap-3 text-sm min-w-0"
            >
              <MapPin className="w-4 h-4 text-[#64FFDA] shrink-0" />
              <span className={`truncate ${origin ? 'text-[#E6F1FF]' : 'text-[#8892B0]'}`}>
                {origin ? origin.label : 'Choose start point'}
              </span>
            </Link>
            <Button
              variant="secondary"
              onClick={() => handleUseCurrentLocation('origin')}
              disabled={locating}
              aria-label="Use current GPS location for start"
            >
              <Navigation className="w-4 h-4 text-[#64FFDA]" />
              {locating ? 'Locating…' : 'GPS'}
            </Button>
          </div>

          {locationError && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3 flex items-start justify-between gap-2 text-xs text-amber-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{locationError}</span>
              </div>
              <Link href="/search?target=origin" className="text-[#64FFDA] font-semibold shrink-0 underline">
                Pick on map
              </Link>
            </div>
          )}

          {stops.map((stop, idx) => (
            <div
              key={stop.id}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0A192F]/70 border border-[#8892B0]/20 flex items-center justify-between gap-2 text-sm"
            >
              <div className="min-w-0">
                <span className="text-xs text-[#64FFDA] font-semibold mr-2">Stop {idx + 1}</span>
                <span className="text-[#E6F1FF] truncate">{stop.label}</span>
                <span className="text-xs text-[#8892B0] ml-2">({stop.stayMin} min)</span>
              </div>
              <button
                type="button"
                onClick={() => removeStop(stop.id)}
                aria-label={`Remove ${stop.label}`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#8892B0] hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}

          <div className="flex items-center justify-between gap-2">
            <Link
              href="/search?target=destination"
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0A192F] border border-[#8892B0]/25 flex items-center gap-3 text-sm min-w-0"
            >
              <MapPin className="w-4 h-4 text-amber-300 shrink-0" />
              <span className={`truncate ${destination ? 'text-[#E6F1FF]' : 'text-[#8892B0]'}`}>
                {destination ? destination.label : 'Choose destination'}
              </span>
            </Link>
            <Button
              variant="secondary"
              onClick={swapEndpoints}
              aria-label="Swap start and destination"
              title="Swap start and destination"
            >
              <ArrowUpDown className="w-4 h-4 text-[#8892B0]" />
            </Button>
            <Button
              variant="secondary"
              onClick={() => handleUseCurrentLocation('destination')}
              disabled={locating}
              aria-label="Use current GPS location for destination"
            >
              <Navigation className="w-4 h-4 text-amber-300" />
              GPS
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {stops.length < 10 && (
              <Link
                href="/search?target=stop"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64FFDA] min-h-[44px] px-2"
              >
                <Plus className="w-4 h-4" /> Add stop ({stops.length}/10)
              </Link>
            )}
            <div className="flex items-center gap-3">
              <Link href="/stops" className="inline-flex items-center gap-1 text-xs text-[#8892B0] hover:text-[#E6F1FF]">
                <ListOrdered className="w-3.5 h-3.5" /> Manage &amp; Save
              </Link>
              {origin && destination && (
                <Link href="/departure" className="inline-flex items-center gap-1 text-xs text-[#8892B0] hover:text-[#E6F1FF]">
                  <Clock className="w-3.5 h-3.5" /> Compare times
                </Link>
              )}
            </div>
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <div className="text-xs font-semibold text-[#8892B0] mb-2">Travel mode</div>
            <div className="flex flex-wrap gap-2">
              <Chip active={vehicle === 'car'} onClick={() => setVehicle('car')}>
                <span className="inline-flex items-center gap-1.5">
                  <Car className="w-4 h-4" /> Car
                </span>
              </Chip>
              <Chip active={vehicle === 'motorcycle'} onClick={() => setVehicle('motorcycle')}>
                <span className="inline-flex items-center gap-1.5">
                  <Bike className="w-4 h-4" /> Motorcycle
                </span>
              </Chip>
              <Chip active={vehicle === 'walking'} onClick={() => setVehicle('walking')}>
                <span className="inline-flex items-center gap-1.5">
                  <Footprints className="w-4 h-4" /> Walking
                </span>
              </Chip>
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-[#8892B0] mb-2">Ranking mode</div>
            <div className="flex flex-wrap gap-2">
              {MODES.map((m) => (
                <Chip key={m.id} active={mode === m.id} onClick={() => setMode(m.id)}>
                  {m.label}
                </Chip>
              ))}
            </div>
          </div>
        </Card>

        <Button
          onClick={handleCompareRoutes}
          disabled={routesMutation.isPending || !origin || !destination}
          className="w-full min-h-[52px] text-base"
        >
          {routesMutation.isPending ? 'Checking routes & conditions…' : 'Compare routes'}
          <ArrowRight className="w-5 h-5" />
        </Button>
      </div>
    </main>
  );
}
