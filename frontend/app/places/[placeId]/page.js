'use client';

import { use } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, Phone, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '../../../services/apiClient';
import { useTripStore } from '../../../stores/useTripStore';
import { Button, Card } from '../../../components/ui/Primitives';

export default function PlaceDetailsPage({ params }) {
  const { placeId } = use(params);
  const router = useRouter();
  const { addStop } = useTripStore();

  const placeQuery = useQuery({
    queryKey: ['place', placeId],
    queryFn: () => apiRequest(`/places/${encodeURIComponent(placeId)}`),
  });

  const place = placeQuery.data;

  function handleAddStop() {
    if (!place) return;
    addStop({ label: place.name, point: { placeId: place.id }, stayMin: 20 });
    toast.success(`Added ${place.name} as a stop.`);
    router.push('/plan');
  }

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <header className="flex items-center gap-3">
        <Button variant="secondary" onClick={() => router.back()} aria-label="Back">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <h1 className="text-xl font-bold text-[#E6F1FF]">{place?.name || 'Place details'}</h1>
      </header>

      {placeQuery.isLoading ? (
        <p className="text-sm text-[#8892B0]">Loading details…</p>
      ) : place ? (
        <>
          <Card className="space-y-2">
            <p className="text-sm text-[#E6F1FF]">{place.address}</p>
            {place.phone && (
              <a href={`tel:${place.phone}`} className="inline-flex items-center gap-2 text-sm text-[#64FFDA]">
                <Phone className="w-4 h-4" /> {place.phone}
              </a>
            )}
            {place.googleMapsUri && (
              <div>
                <a
                  href={place.googleMapsUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-[#8892B0] hover:text-[#E6F1FF] underline"
                >
                  Open in Google Maps <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </Card>

          <Button className="w-full min-h-[48px]" onClick={handleAddStop}>
            <Plus className="w-4 h-4" /> Add as stop
          </Button>
        </>
      ) : (
        <p className="text-sm text-[#8892B0]">Place not found.</p>
      )}
    </main>
  );
}
