'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Trash2, Play } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '../../services/apiClient';
import { useTripStore } from '../../stores/useTripStore';
import { Button, Card } from '../../components/ui/Primitives';

export default function TripsPage() {
  const router = useRouter();
  const { loadSavedTrip } = useTripStore();
  const [trips, setTrips] = useState([]);
  const [loadingId, setLoadingId] = useState(null);

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('safe-travel-saved-trips') || '[]');
    setTrips(saved);
  }, []);

  async function handleResume(t) {
    setLoadingId(t.id);
    try {
      const trip = await apiRequest(`/trips/${t.id}`, {
        headers: { 'x-trip-token': t.token },
      });
      loadSavedTrip(trip);
      toast.success('Trip loaded from PostgreSQL!');
      router.push('/plan');
    } catch (err) {
      toast.error(err.message || 'Could not load saved trip.');
    } finally {
      setLoadingId(null);
    }
  }

  async function handleDelete(t) {
    try {
      await apiRequest(`/trips/${t.id}`, {
        method: 'DELETE',
        headers: { 'x-trip-token': t.token },
      }).catch(() => {});
      const next = trips.filter((item) => item.id !== t.id);
      setTrips(next);
      localStorage.setItem('safe-travel-saved-trips', JSON.stringify(next));
      toast.success('Saved trip removed.');
    } catch (err) {
      toast.error(err.message || 'Could not delete trip.');
    }
  }

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <header className="flex items-center gap-3">
        <Button variant="secondary" onClick={() => router.back()} aria-label="Back">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold text-[#E6F1FF]">My saved trips</h1>
          <p className="text-xs text-[#8892B0]">Stored in PostgreSQL • No account needed</p>
        </div>
      </header>

      {trips.length === 0 ? (
        <Card>
          <p className="text-sm text-[#8892B0]">
            No saved trips yet. Compare routes or open Stops and tap Save to store a trip.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {trips.map((t) => (
            <Card key={t.id} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#E6F1FF] truncate">{t.title}</div>
                <div className="text-xs text-[#8892B0]">
                  Expires {new Date(t.expiresAt).toLocaleDateString()}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="secondary"
                  onClick={() => handleResume(t)}
                  disabled={loadingId === t.id}
                >
                  <Play className="w-3.5 h-3.5 text-[#64FFDA]" />
                  {loadingId === t.id ? 'Loading…' : 'Resume'}
                </Button>
                <button
                  type="button"
                  onClick={() => handleDelete(t)}
                  aria-label="Delete saved trip"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#8892B0] hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
