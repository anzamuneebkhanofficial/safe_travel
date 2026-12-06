'use client';

import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useTripStore } from '../../stores/useTripStore';
import { apiRequest } from '../../services/apiClient';
import { Button, Card } from '../../components/ui/Primitives';

export default function ReroutePage() {
  const router = useRouter();
  const { origin, destination, stops, vehicle, mode, avoid, consider, setRoutesResult } = useTripStore();

  const rerouteMutation = useMutation({
    mutationFn: () =>
      apiRequest('/routes', {
        method: 'POST',
        body: {
          origin: origin?.point,
          destination: destination?.point,
          stops: stops.map((s) => ({ point: s.point, stayMin: s.stayMin, optional: s.optional })),
          vehicle,
          departureTime: 'now',
          mode,
          avoid,
          consider,
        },
        timeoutMs: 25000,
      }),
    onSuccess: (data) => {
      setRoutesResult(data);
      toast.success('Route updated!');
      router.push('/follow');
    },
    onError: (err) => toast.error(err.message || 'Could not recalculate route.'),
  });

  return (
    <main className="min-h-dvh max-w-md mx-auto px-4 py-10 space-y-5">
      <header className="flex items-center gap-3">
        <Button variant="secondary" onClick={() => router.push('/follow')} aria-label="Back">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <h1 className="text-xl font-bold text-[#E6F1FF]">Reroute available</h1>
      </header>

      <Card className="space-y-2 text-sm text-[#8892B0]">
        <p>You appear to be off the planned route or conditions have changed.</p>
        <p>Recalculate from your current point while keeping your remaining stops?</p>
      </Card>

      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={() => router.push('/follow')}>
          Keep current
        </Button>
        <Button
          className="flex-1"
          disabled={!origin?.point || !destination?.point || rerouteMutation.isPending}
          onClick={() => rerouteMutation.mutate()}
        >
          <RefreshCw className="w-4 h-4" />
          {rerouteMutation.isPending ? 'Updating…' : 'Recalculate'}
        </Button>
      </div>
    </main>
  );
}
