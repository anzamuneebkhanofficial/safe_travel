'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Star, MapPin, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '../../services/apiClient';
import { useTripStore } from '../../stores/useTripStore';
import { Button, Card, Chip } from '../../components/ui/Primitives';

const CATEGORIES = [
  { id: 'restaurant', label: 'Food' },
  { id: 'petrol pump', label: 'Fuel' },
  { id: 'ev charging station', label: 'EV Charge' },
  { id: 'hotel', label: 'Stay' },
  { id: 'rest area', label: 'Rest' },
  { id: 'hospital', label: 'Hospital' },
  { id: 'police station', label: 'Police' },
  { id: 'car repair', label: 'Mechanic' },
];

function PlacesContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { origin, routesResult, selectedRouteIndex, addStop } = useTripStore();

  const activeRoute =
    routesResult?.routes?.find((r) => r.index === selectedRouteIndex) ||
    routesResult?.routes?.[0];

  const [mode, setMode] = useState(params.get('along') && activeRoute?.polyline ? 'along' : 'nearby');
  const [category, setCategory] = useState('restaurant');
  const [openNow, setOpenNow] = useState(false);

  const center = origin?.point?.lat ? origin.point : { lat: 31.5204, lng: 74.3587 };

  const placesQuery = useQuery({
    queryKey: ['places', mode, category, openNow, center.lat, center.lng, activeRoute?.polyline],
    queryFn: () => {
      if (mode === 'along' && activeRoute?.polyline) {
        return apiRequest('/places/along-route', {
          method: 'POST',
          body: {
            polyline: activeRoute.polyline,
            origin: origin?.point?.lat ? origin.point : undefined,
            category,
            openNow,
          },
        });
      }
      return apiRequest('/places/nearby', {
        method: 'POST',
        body: { center, radius: 15000, category, openNow },
      });
    },
  });

  const places = placesQuery.data?.places || [];

  function handleQuickAdd(p) {
    addStop({
      label: p.name,
      point: p.id && !p.id.startsWith('sample-') ? { placeId: p.id } : { lat: p.lat || center.lat, lng: p.lng || center.lng },
      stayMin: 20,
    });
    toast.success(`Added ${p.name} as a stop!`);
    router.push('/plan');
  }

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={() => router.back()} aria-label="Back">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-[#E6F1FF]">Explore places</h1>
            <p className="text-xs text-[#8892B0]">
              {mode === 'along' ? 'Along your chosen route' : 'Around your start point'}
            </p>
          </div>
        </div>
        <Chip active={openNow} onClick={() => setOpenNow((v) => !v)}>
          Open now
        </Chip>
      </header>

      {activeRoute?.polyline && (
        <div className="flex gap-2">
          <Chip active={mode === 'along'} onClick={() => setMode('along')}>
            Along route
          </Chip>
          <Chip active={mode === 'nearby'} onClick={() => setMode('nearby')}>
            Nearby
          </Chip>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <Chip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>
            {c.label}
          </Chip>
        ))}
      </div>

      {placesQuery.isLoading ? (
        <p className="text-sm text-[#8892B0]">Searching places…</p>
      ) : places.length === 0 ? (
        <Card>
          <p className="text-sm text-[#8892B0]">No matching places found.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {places.map((p) => (
            <Card key={p.id} className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/places/${encodeURIComponent(p.id)}`} className="min-w-0 flex-1">
                  <h2 className="text-base font-bold text-[#E6F1FF] hover:text-[#64FFDA] transition-colors">
                    {p.name}
                  </h2>
                  <p className="text-xs text-[#8892B0] flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" /> {p.address}
                  </p>
                </Link>
                {p.rating && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#64FFDA] shrink-0">
                    <Star className="w-3.5 h-3.5" /> {p.rating} ({p.userRatingCount})
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="text-xs text-[#8892B0] flex gap-3">
                  {p.openNow !== null && (
                    <span className={p.openNow ? 'text-[#64FFDA]' : 'text-red-300'}>
                      {p.openNow ? 'Open now' : 'Closed'}
                    </span>
                  )}
                  {p.detourMin > 0 && <span>+{p.detourMin} min detour</span>}
                </div>
                <Button variant="secondary" onClick={() => handleQuickAdd(p)}>
                  <Plus className="w-3.5 h-3.5 text-[#64FFDA]" /> Add stop
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}

export default function PlacesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[#8892B0]">Loading places…</div>}>
      <PlacesContent />
    </Suspense>
  );
}
