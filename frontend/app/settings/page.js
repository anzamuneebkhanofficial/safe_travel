'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useTripStore } from '../../stores/useTripStore';
import { Button, Card, Chip } from '../../components/ui/Primitives';

export default function SettingsPage() {
  const router = useRouter();
  const {
    language,
    units,
    vehicleRangeKm,
    setLanguage,
    setUnits,
    setVehicleRangeKm,
    clearRecents,
    resetTrip,
  } = useTripStore();

  useEffect(() => {
    document.documentElement.dir = language === 'ur' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  function handleClearAll() {
    clearRecents();
    resetTrip();
    localStorage.removeItem('safe-travel-saved-trips');
    toast.success('All local device data cleared.');
  }

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <header className="flex items-center gap-3">
        <Button variant="secondary" onClick={() => router.back()} aria-label="Back">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <h1 className="text-xl font-bold text-[#E6F1FF]">Settings</h1>
      </header>

      <Card className="space-y-3">
        <div className="text-xs font-semibold text-[#8892B0]">Language</div>
        <div className="flex gap-2">
          <Chip active={language === 'en'} onClick={() => setLanguage('en')}>English</Chip>
          <Chip active={language === 'ur'} onClick={() => setLanguage('ur')}>اردو (RTL)</Chip>
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="text-xs font-semibold text-[#8892B0]">Units</div>
        <div className="flex gap-2">
          <Chip active={units === 'km'} onClick={() => setUnits('km')}>km / °C</Chip>
          <Chip active={units === 'mi'} onClick={() => setUnits('mi')}>miles / °F</Chip>
        </div>
      </Card>

      <Card className="space-y-2">
        <label className="block text-xs font-semibold text-[#8892B0]">
          Vehicle range on full tank / charge (km)
        </label>
        <input
          type="number"
          min={50}
          max={1500}
          value={vehicleRangeKm}
          onChange={(e) => setVehicleRangeKm(Number(e.target.value) || 450)}
          className="w-full min-h-[44px] px-4 rounded-xl bg-[#0A192F] border border-[#8892B0]/25 text-sm text-[#E6F1FF]"
        />
        <p className="text-xs text-[#8892B0]">
          Used to suggest fuel or charging stops before 20% reserve.
        </p>
      </Card>

      <Button variant="danger" className="w-full min-h-[48px]" onClick={handleClearAll}>
        <Trash2 className="w-4 h-4" /> Clear all device data
      </Button>
    </main>
  );
}
