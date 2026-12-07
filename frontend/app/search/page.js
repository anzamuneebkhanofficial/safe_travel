'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, MapPin, Search, Clock, Trash2, Navigation } from 'lucide-react';
import { toast } from 'sonner';
import { useTripStore } from '../../stores/useTripStore';
import { useGeolocation } from '../../hooks/useGeolocation';
import { apiRequest } from '../../services/apiClient';
import { Button, Card } from '../../components/ui/Primitives';
import { SafeMap } from '../../components/map/SafeMap';

function SearchContent() {
  const router = useRouter();
  const params = useSearchParams();
  const target = params.get('target') || 'destination';

  const {
    origin,
    setOrigin,
    setDestination,
    addStop,
    recents,
    addRecent,
    clearRecents,
  } = useTripStore();

  const { locate, locating } = useGeolocation();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [resolvingId, setResolvingId] = useState(null);
  const [searchError, setSearchError] = useState(null);
  const [sessionToken] = useState(() => crypto.randomUUID());

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearchError(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const res = await apiRequest('/places/autocomplete', {
          method: 'POST',
          body: {
            query: trimmed,
            sessionToken,
            ...(origin?.point?.lat ? { lat: origin.point.lat, lng: origin.point.lng } : {}),
          },
          signal: controller.signal,
          timeoutMs: 8000,
        });
        setSuggestions(res?.suggestions || []);
      } catch (err) {
        if (err.code !== 'TIMEOUT' && err.name !== 'AbortError') {
          setSearchError(err.message || 'Search failed.');
        }
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, sessionToken, origin?.point?.lat, origin?.point?.lng]);

  function selectPlace(place, source = 'manual') {
    const enriched = { ...place, source };
    addRecent(enriched);
    if (target === 'origin') setOrigin(enriched);
    else if (target === 'stop') addStop({ ...enriched, stayMin: 15 });
    else setDestination(enriched);
    router.push('/plan');
  }

  async function handleSelectSuggestion(s) {
    setResolvingId(s.placeId);
    try {
      const details = await apiRequest(`/places/${encodeURIComponent(s.placeId)}`, {
        timeoutMs: 5000,
      });
      selectPlace({
        label: s.mainText,
        point: {
          placeId: s.placeId,
          ...(typeof details?.lat === 'number' && typeof details?.lng === 'number'
            ? { lat: details.lat, lng: details.lng }
            : {}),
        },
      });
    } catch {
      selectPlace({ label: s.mainText, point: { placeId: s.placeId } });
    } finally {
      setResolvingId(null);
    }
  }

  async function handleUseGps() {
    const res = await locate();
    if (res) {
      selectPlace({ label: res.label, point: res.point }, 'gps');
    } else {
      toast.error('Could not get GPS location.');
    }
  }

  async function handleMapPick(latLng) {
    let label = `Pinned (${latLng.lat.toFixed(4)}, ${latLng.lng.toFixed(4)})`;
    try {
      const rev = await apiRequest(`/places/reverse?lat=${latLng.lat}&lng=${latLng.lng}`);
      if (rev?.label) label = rev.label;
    } catch {
      // fallback to coordinates
    }
    selectPlace({ label, point: { lat: latLng.lat, lng: latLng.lng } });
  }

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={() => router.back()} aria-label="Go back">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-[#E6F1FF]">
              {target === 'origin' ? 'Select start' : target === 'stop' ? 'Add stop' : 'Select destination'}
            </h1>
            <p className="text-xs text-[#8892B0]">Live Google Places search across Pakistan</p>
          </div>
        </div>
        <Button variant="secondary" onClick={handleUseGps} disabled={locating}>
          <Navigation className="w-4 h-4 text-[#64FFDA]" />
          {locating ? 'Locating…' : 'GPS'}
        </Button>
      </header>

      <div className="relative">
        <Search className="w-4 h-4 text-[#8892B0] absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search any place (e.g. UET Lahore, Liberty, Gulberg)…"
          className="w-full min-h-[48px] pl-11 pr-4 rounded-full bg-[#172A45] border border-[#8892B0]/25 text-sm text-[#E6F1FF] placeholder:text-[#8892B0] focus:outline-none focus:border-[#64FFDA]"
        />
      </div>

      {query.trim().length >= 2 && (
        <Card className="space-y-1.5">
          <div className="text-xs font-semibold text-[#64FFDA]">
            {searching ? 'Searching places…' : 'Suggestions'}
          </div>
          {searchError ? (
            <p className="text-xs text-red-300 py-2">{searchError}</p>
          ) : !searching && suggestions.length === 0 ? (
            <p className="text-xs text-[#8892B0] py-2">
              No matching places found. Try a different spelling or tap the map below.
            </p>
          ) : (
            suggestions.map((s) => (
              <button
                key={s.placeId}
                type="button"
                disabled={resolvingId === s.placeId}
                onClick={() => handleSelectSuggestion(s)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-[#0A192F] flex items-center gap-3 text-left text-sm text-[#E6F1FF] cursor-pointer disabled:opacity-60"
              >
                <MapPin className="w-4 h-4 text-[#64FFDA] shrink-0" />
                <div className="min-w-0">
                  <div className="font-medium truncate">{s.mainText}</div>
                  {s.secondaryText && (
                    <div className="text-xs text-[#8892B0] truncate">{s.secondaryText}</div>
                  )}
                </div>
              </button>
            ))
          )}
        </Card>
      )}

      {recents.length > 0 && (
        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#8892B0]">Recent searches</span>
            <button
              type="button"
              onClick={clearRecents}
              className="text-xs text-[#8892B0] hover:text-red-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
          {recents.map((place, i) => (
            <button
              key={i}
              type="button"
              onClick={() => selectPlace(place)}
              className="w-full min-h-[44px] px-3 rounded-xl hover:bg-[#0A192F] flex items-center gap-3 text-left text-sm text-[#E6F1FF] cursor-pointer"
            >
              <Clock className="w-4 h-4 text-[#8892B0] shrink-0" />
              <span className="truncate">{place.label}</span>
            </button>
          ))}
        </Card>
      )}

      <div className="space-y-2">
        <div className="text-xs font-semibold text-[#8892B0]">Or tap map to pick exact point</div>
        <SafeMap
          className="h-56 w-full"
          center={origin?.point?.lat ? origin.point : undefined}
          zoom={origin?.point?.lat ? 13 : 7}
          onMapClick={handleMapPick}
        />
      </div>
    </main>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[#8892B0]">Loading search…</div>}>
      <SearchContent />
    </Suspense>
  );
}
