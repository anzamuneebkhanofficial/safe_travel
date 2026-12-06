'use client';

import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Clock } from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { useTripStore } from '../../stores/useTripStore';
import { Button, Card, StatPill } from '../../components/ui/Primitives';

export default function DeparturePage() {
  const router = useRouter();
  const { origin, destination, vehicle, avoid, consider } = useTripStore();

  const depQuery = useQuery({
    queryKey: ['departure-options', origin?.label, destination?.label],
    enabled: Boolean(origin?.point && destination?.point),
    queryFn: () =>
      apiRequest('/departure-options', {
        method: 'POST',
        body: {
          origin: origin.point,
          destination: destination.point,
          vehicle,
          avoid,
          consider,
        },
      }),
  });

  const options = depQuery.data?.options || [];

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <header className="flex items-center gap-3">
        <Button variant="secondary" onClick={() => router.back()} aria-label="Back">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold text-[#E6F1FF]">Compare departure times</h1>
          <p className="text-xs text-[#8892B0]">Now, +3 hours, and +6 hours</p>
        </div>
      </header>

      {depQuery.isLoading ? (
        <p className="text-sm text-[#8892B0]">Comparing 3 departure times…</p>
      ) : (
        <div className="space-y-3">
          {options.map((opt, idx) => (
            <Card key={idx} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-[#E6F1FF]">
                  <Clock className="w-4 h-4 text-[#64FFDA]" />
                  {new Date(opt.departureTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span className="text-sm font-semibold text-[#64FFDA]">Risk {opt.risk}/100</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <StatPill label="Duration" value={`${Math.round(opt.durationSec / 60)} min`} />
                <StatPill label="Top warning" value={opt.topWarning || 'None'} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
