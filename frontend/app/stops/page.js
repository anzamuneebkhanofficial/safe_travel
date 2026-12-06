'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowUp, ArrowDown, Trash2, Save, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useTripStore } from '../../stores/useTripStore';
import { apiRequest } from '../../services/apiClient';
import { Button, Card } from '../../components/ui/Primitives';

export default function StopsPage() {
  const router = useRouter();
  const { origin, destination, stops, vehicle, moveStop, removeStop, updateStop } = useTripStore();
  const [optimizing, setOptimizing] = useState(false);

  const totalStayMin = stops.reduce((s, st) => s + (st.stayMin || 0), 0);

  async function handleOptimize() {
    if (!origin?.point || !destination?.point || stops.length < 2) {
      toast.error('Need origin, destination, and at least 2 stops to optimize.');
      return;
    }
    setOptimizing(true);
    try {
      const res = await apiRequest('/routes/optimize-order', {
        method: 'POST',
        body: {
          origin: origin.point,
          destination: destination.point,
          stops: stops.map((s) => ({ point: s.point, stayMin: s.stayMin, optional: s.optional })),
          vehicle,
        },
      });
      if (Array.isArray(res.order) && res.order.length === stops.length) {
        const reordered = res.order.map((idx) => stops[idx]).filter(Boolean);
        reordered.forEach((st, i) => {
          const curIdx = stops.findIndex((x) => x.id === st.id);
          if (curIdx !== -1 && curIdx !== i) moveStop(curIdx, i);
        });
        toast.success('Stop order optimized!');
      }
    } catch (err) {
      toast.error(err.message || 'Could not optimize stops.');
    } finally {
      setOptimizing(false);
    }
  }

  async function handleSaveTrip() {
    if (!origin?.point || !destination?.point) {
      toast.error('Set origin and destination first.');
      return;
    }
    try {
      const payload = {
        title: `${origin.label} → ${destination.label}`.slice(0, 120),
        vehicle,
        stops: [
          { label: origin.label, ownLat: origin.point.lat, ownLng: origin.point.lng, stayMin: 0 },
          ...stops.map((s) => ({
            label: s.label,
            ownLat: s.point?.lat,
            ownLng: s.point?.lng,
            placeId: s.point?.placeId,
            stayMin: s.stayMin,
            isOptional: s.optional,
          })),
          { label: destination.label, ownLat: destination.point.lat, ownLng: destination.point.lng, stayMin: 0 },
        ],
      };
      const res = await apiRequest('/trips', { method: 'POST', body: payload });
      const saved = JSON.parse(localStorage.getItem('safe-travel-saved-trips') || '[]');
      saved.unshift({ id: res.id, token: res.token, title: payload.title, expiresAt: res.expiresAt });
      localStorage.setItem('safe-travel-saved-trips', JSON.stringify(saved.slice(0, 20)));
      toast.success('Trip saved! View it in My Trips.');
    } catch (err) {
      toast.error(err.message || 'Could not save trip.');
    }
  }

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={() => router.back()} aria-label="Back">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-[#E6F1FF]">Journey &amp; Stops</h1>
            <p className="text-xs text-[#8892B0]">
              {stops.length}/10 stops • {totalStayMin} min total stay
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {stops.length >= 2 && (
            <Button variant="secondary" onClick={handleOptimize} disabled={optimizing}>
              <Sparkles className="w-4 h-4 text-[#64FFDA]" /> {optimizing ? 'Optimizing…' : 'Optimize'}
            </Button>
          )}
          <Button variant="secondary" onClick={handleSaveTrip}>
            <Save className="w-4 h-4 text-[#64FFDA]" /> Save
          </Button>
        </div>
      </header>

      <Card className="space-y-3">
        {stops.length === 0 ? (
          <p className="text-sm text-[#8892B0]">No intermediate stops added yet.</p>
        ) : (
          stops.map((stop, idx) => (
            <div key={stop.id} className="p-3 rounded-xl bg-[#0A192F] border border-[#8892B0]/20 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#E6F1FF]">
                  {idx + 1}. {stop.label}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveStop(idx, idx - 1)}
                    aria-label="Move up"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#8892B0] hover:text-[#64FFDA] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === stops.length - 1}
                    onClick={() => moveStop(idx, idx + 1)}
                    aria-label="Move down"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#8892B0] hover:text-[#64FFDA] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeStop(stop.id)}
                    aria-label="Remove stop"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#8892B0] hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs text-[#8892B0]">
                <label className="flex items-center gap-2">
                  Stay (min):
                  <input
                    type="number"
                    min={0}
                    max={1440}
                    value={stop.stayMin}
                    onChange={(e) => updateStop(stop.id, { stayMin: Number(e.target.value) || 0 })}
                    className="w-16 px-2 py-1 rounded bg-[#172A45] text-[#E6F1FF] border border-[#8892B0]/25"
                  />
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stop.optional}
                    onChange={(e) => updateStop(stop.id, { optional: e.target.checked })}
                    className="accent-[#64FFDA]"
                  />
                  Optional
                </label>
              </div>
            </div>
          ))
        )}
      </Card>
    </main>
  );
}
