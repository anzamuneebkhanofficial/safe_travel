'use client';

import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { useTripStore } from '../../stores/useTripStore';
import { Button, Card, StatPill } from '../../components/ui/Primitives';

export default function ArrivedPage() {
  const { lastCompletedTrip } = useTripStore();

  const distance = lastCompletedTrip?.distanceMeters
    ? `${(lastCompletedTrip.distanceMeters / 1000).toFixed(1)} km`
    : '—';
  const duration = lastCompletedTrip?.durationSec
    ? `${Math.round(lastCompletedTrip.durationSec / 60)} min`
    : '—';
  const stops = lastCompletedTrip?.stopsCount ?? 0;

  return (
    <main className="min-h-dvh max-w-md mx-auto px-4 py-10 flex flex-col justify-center gap-6">
      <div className="space-y-4 text-center">
        <div className="w-16 h-16 rounded-full bg-[#64FFDA]/15 text-[#64FFDA] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[#E6F1FF]">You have arrived</h1>
          <p className="text-sm text-[#8892B0] mt-1">
            {lastCompletedTrip?.destinationLabel || 'Destination reached safely'}
          </p>
        </div>
      </div>

      <Card className="grid grid-cols-3 gap-2 text-left">
        <StatPill label="Distance" value={distance} />
        <StatPill label="Duration" value={duration} />
        <StatPill label="Stops" value={String(stops)} />
      </Card>

      <Link href="/plan" className="w-full">
        <Button className="w-full min-h-[52px]">Plan another journey</Button>
      </Link>
    </main>
  );
}
