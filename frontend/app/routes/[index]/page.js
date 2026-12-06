'use client';

import { use } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ExternalLink, Navigation } from 'lucide-react';
import { useTripStore } from '../../../stores/useTripStore';
import { Button, Card, StatPill, WarningBanner } from '../../../components/ui/Primitives';

export default function RouteDetailsPage({ params }) {
  const { index } = use(params);
  const router = useRouter();
  const { routesResult, origin, destination } = useTripStore();

  const route =
    routesResult?.routes?.find((r) => String(r.index) === String(index)) ||
    routesResult?.routes?.[Number(index)];

  if (!route) {
    return (
      <main className="min-h-dvh max-w-2xl mx-auto px-4 py-10 text-center space-y-4">
        <h1 className="text-xl font-bold text-[#E6F1FF]">Route not found</h1>
        <Button onClick={() => router.push('/routes')}>Back to routes</Button>
      </main>
    );
  }

  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    origin?.point?.lat ? `${origin.point.lat},${origin.point.lng}` : origin?.label || ''
  )}&destination=${encodeURIComponent(
    destination?.point?.lat
      ? `${destination.point.lat},${destination.point.lng}`
      : destination?.label || ''
  )}`;

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <header className="flex items-center gap-3">
        <Button variant="secondary" onClick={() => router.back()} aria-label="Back">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold text-[#E6F1FF]">{route.summary}</h1>
          <p className="text-xs text-[#8892B0]">Checked {new Date(route.checkedAt).toLocaleTimeString()}</p>
        </div>
      </header>

      <div className="grid grid-cols-3 gap-2">
        <StatPill label="Duration" value={`${Math.round(route.durationSec / 60)} min`} />
        <StatPill label="Distance" value={`${(route.distanceMeters / 1000).toFixed(1)} km`} />
        <StatPill label="Risk" value={`${route.risk}/100`} />
      </div>

      <Card className="space-y-3">
        <h2 className="text-sm font-semibold text-[#8892B0]">Conditions &amp; Advisories</h2>
        {route.warnings?.length > 0 ? (
          route.warnings.map((w, i) => (
            <WarningBanner
              key={i}
              severity={w.severity}
              title={w.title}
              source={w.source || 'Weather & Advisories'}
            />
          ))
        ) : (
          <p className="text-sm text-[#8892B0]">
            {route.weatherUnknown
              ? 'Weather data is unavailable for parts of this route.'
              : 'No active weather or advisory warnings detected.'}
          </p>
        )}
      </Card>

      <Card className="space-y-2">
        <h2 className="text-sm font-semibold text-[#8892B0]">Route steps</h2>
        <ol className="space-y-2 text-sm text-[#E6F1FF]">
          {(route.steps || []).slice(0, 10).map((st, idx) => (
            <li key={idx} className="flex justify-between gap-3 py-1.5 border-b border-[#8892B0]/10 last:border-0">
              <span>{st.instruction}</span>
              <span className="text-xs text-[#8892B0] shrink-0">
                {(st.distanceMeters / 1000).toFixed(1)} km
              </span>
            </li>
          ))}
        </ol>
      </Card>

      <div className="flex flex-col sm:flex-row gap-3">
        <Button className="flex-1 min-h-[52px]" onClick={() => router.push('/follow')}>
          <Navigation className="w-4 h-4" />
          Follow route
        </Button>
        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 min-h-[52px] px-5 rounded-full bg-[#172A45] text-[#E6F1FF] border border-[#8892B0]/30 hover:border-[#64FFDA]/60 font-semibold text-sm inline-flex items-center justify-center gap-2"
        >
          Open in Google Maps
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </main>
  );
}
