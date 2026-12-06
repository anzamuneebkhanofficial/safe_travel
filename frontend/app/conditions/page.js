'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckSquare } from 'lucide-react';
import { useTripStore } from '../../stores/useTripStore';
import { Button, Card, WarningBanner } from '../../components/ui/Primitives';

const CHECKLIST = [
  'Check tyre pressure, brakes, and headlights/fog lights',
  'Carry drinking water, power bank, and basic first-aid kit',
  'Verify fuel or EV charge before long motorway stretches',
];

export default function ConditionsPage() {
  const router = useRouter();
  const { routesResult, selectedRouteIndex } = useTripStore();
  const route =
    routesResult?.routes?.find((r) => r.index === selectedRouteIndex) ||
    routesResult?.routes?.[0];

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <header className="flex items-center gap-3">
        <Button variant="secondary" onClick={() => router.back()} aria-label="Back">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <h1 className="text-xl font-bold text-[#E6F1FF]">Conditions &amp; Checklist</h1>
      </header>

      <Card className="space-y-3">
        <h2 className="text-sm font-semibold text-[#8892B0]">Active route warnings</h2>
        {route?.warnings?.length ? (
          route.warnings.map((w, i) => (
            <WarningBanner key={i} severity={w.severity} title={w.title} source={w.source || 'Weather & Advisories'} />
          ))
        ) : (
          <p className="text-sm text-[#8892B0]">Nothing notable detected for the selected route.</p>
        )}
      </Card>

      <Card className="space-y-2">
        <h2 className="text-sm font-semibold text-[#8892B0]">Pre-trip safety checklist</h2>
        {CHECKLIST.map((item) => (
          <div key={item} className="flex items-start gap-2.5 text-sm text-[#E6F1FF] py-1">
            <CheckSquare className="w-4 h-4 text-[#64FFDA] shrink-0 mt-0.5" />
            <span>{item}</span>
          </div>
        ))}
      </Card>
    </main>
  );
}
