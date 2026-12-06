'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useTripStore } from '../../stores/useTripStore';
import { Button, Card, SwitchRow } from '../../components/ui/Primitives';

export default function PreferencesPage() {
  const router = useRouter();
  const { avoid, consider, setAvoid, setConsider } = useTripStore();

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <header className="flex items-center gap-3">
        <Button variant="secondary" onClick={() => router.back()} aria-label="Back">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold text-[#E6F1FF]">Preferences</h1>
          <p className="text-xs text-[#8892B0]">Avoid options recalculate routes; warnings re-rank</p>
        </div>
      </header>

      <Card className="divide-y divide-[#8892B0]/15">
        <div className="pb-2 text-xs font-semibold text-[#8892B0]">Route avoidances</div>
        <SwitchRow
          label="Avoid tolls"
          checked={avoid.tolls}
          onChange={(v) => setAvoid({ tolls: v })}
        />
        <SwitchRow
          label="Avoid highways"
          checked={avoid.highways}
          onChange={(v) => setAvoid({ highways: v })}
        />
        <SwitchRow
          label="Avoid ferries"
          checked={avoid.ferries}
          onChange={(v) => setAvoid({ ferries: v })}
        />
      </Card>

      <Card className="divide-y divide-[#8892B0]/15">
        <div className="pb-2 text-xs font-semibold text-[#8892B0]">Conditions to consider</div>
        <SwitchRow
          label="Fog &amp; low visibility"
          checked={consider.fog}
          onChange={(v) => setConsider({ fog: v })}
        />
        <SwitchRow
          label="Rain &amp; storms"
          checked={consider.rain}
          onChange={(v) => setConsider({ rain: v })}
        />
        <SwitchRow
          label="Snow &amp; ice"
          checked={consider.snow}
          onChange={(v) => setConsider({ snow: v })}
        />
        <SwitchRow
          label="Extreme heat"
          checked={consider.heat}
          onChange={(v) => setConsider({ heat: v })}
        />
        <SwitchRow
          label="High wind"
          checked={consider.wind}
          onChange={(v) => setConsider({ wind: v })}
        />
        <SwitchRow
          label="Smog &amp; air quality"
          checked={consider.smog}
          onChange={(v) => setConsider({ smog: v })}
        />
        <SwitchRow
          label="Night driving"
          checked={consider.night}
          onChange={(v) => setConsider({ night: v })}
        />
      </Card>

      <Button className="w-full min-h-[48px]" onClick={() => router.push('/plan')}>
        Done
      </Button>
    </main>
  );
}
