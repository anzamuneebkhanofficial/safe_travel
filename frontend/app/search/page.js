'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import { ArrowLeft, MapPin, Search, Clock, Trash2 } from 'lucide-react';
import { useTripStore } from '../../stores/useTripStore';
import { Button, Card } from '../../components/ui/Primitives';
import { SafeMap } from '../../components/map/SafeMap';

const QUICK_PLACES = [
  { label: 'Lahore (Liberty)', point: { lat: 31.5112, lng: 74.3425 } },
  { label: 'Islamabad (Zero Point)', point: { lat: 33.6844, lng: 73.0479 } },
  { label: 'Rawalpindi (Saddar)', point: { lat: 33.5973, lng: 73.0479 } },
  { label: 'Karachi (Clifton)', point: { lat: 24.8138, lng: 67.0299 } },
  { label: 'Murree (Mall Road)', point: { lat: 33.907, lng: 73.3943 } },
  { label: 'Multan (Cantt)', point: { lat: 30.1984, lng: 71.4687 } },
];

function AutocompleteList({ query, onSelect }) {
  const placesLib = useMapsLibrary('places');
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!placesLib || trimmed.length < 3) {
      setPredictions([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const sessionToken = new placesLib.AutocompleteSessionToken();
        const { suggestions } =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: trimmed,
            includedRegionCodes: ['pk'],
            sessionToken,
          });
        if (!cancelled) {
          setPredictions(suggestions || []);
        }
      } catch {
        if (!cancelled) setPredictions([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [placesLib, query]);

  if (query.trim().length < 3) return null;

  return (
    <Card className="space-y-1.5">
      <div className="text-xs font-semibold text-[#64FFDA]">
        {loading ? 'Searching Google Places…' : 'Google Places suggestions'}
      </div>
      {!loading && predictions.length === 0 ? (
        <p className="text-xs text-[#8892B0] py-2">
          No Google suggestions. Try a different spelling or tap the map below.
        </p>
      ) : (
        predictions.map((s) => {
          const pred = s.placePrediction;
          if (!pred) return null;
          const mainText = pred.mainText?.text || pred.text?.text || 'Place';
          const fullText = pred.text?.text || mainText;
          return (
            <button
              key={pred.placeId}
              type="button"
              onClick={() =>
                onSelect({
                  label: mainText,
                  point: { placeId: pred.placeId },
                })
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-[#0A192F] flex items-center gap-3 text-left text-sm text-[#E6F1FF] cursor-pointer"
            >
              <MapPin className="w-4 h-4 text-[#64FFDA] shrink-0" />
              <div className="min-w-0">
                <div className="font-medium truncate">{mainText}</div>
                <div className="text-xs text-[#8892B0] truncate">{fullText}</div>
              </div>
            </button>
          );
        })
      )}
    </Card>
  );
}

function SearchContent() {
  const router = useRouter();
  const params = useSearchParams();
  const target = params.get('target') || 'destination';

  const { setOrigin, setDestination, addStop, recents, addRecent, clearRecents } = useTripStore();
  const [query, setQuery] = useState('');
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY;

  const filteredPresets =
    query.trim().length >= 3
      ? QUICK_PLACES.filter((p) => p.label.toLowerCase().includes(query.toLowerCase()))
      : QUICK_PLACES;

  function selectPlace(place) {
    addRecent(place);
    if (target === 'origin') setOrigin(place);
    else if (target === 'stop') addStop({ ...place, stayMin: 15 });
    else setDestination(place);
    router.push('/plan');
  }

  function handleMapPick(latLng) {
    selectPlace({
      label: `Pinned (${latLng.lat.toFixed(4)}, ${latLng.lng.toFixed(4)})`,
      point: { lat: latLng.lat, lng: latLng.lng },
    });
  }

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <header className="flex items-center gap-3">
        <Button variant="secondary" onClick={() => router.back()} aria-label="Go back">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold text-[#E6F1FF]">
            {target === 'origin' ? 'Select start' : target === 'stop' ? 'Add stop' : 'Select destination'}
          </h1>
          <p className="text-xs text-[#8892B0]">Search any city, street, or tap on the map</p>
        </div>
      </header>

      <div className="relative">
        <Search className="w-4 h-4 text-[#8892B0] absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search any place in Pakistan (3+ chars)…"
          className="w-full min-h-[48px] pl-11 pr-4 rounded-full bg-[#172A45] border border-[#8892B0]/25 text-sm text-[#E6F1FF] placeholder:text-[#8892B0] focus:outline-none focus:border-[#64FFDA]"
        />
      </div>

      {apiKey && (
        <APIProvider apiKey={apiKey}>
          <AutocompleteList query={query} onSelect={selectPlace} />
        </APIProvider>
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
              <span>{place.label}</span>
            </button>
          ))}
        </Card>
      )}

      {filteredPresets.length > 0 && (
        <Card className="space-y-2">
          <div className="text-xs font-semibold text-[#8892B0]">Quick cities</div>
          {filteredPresets.map((place) => (
            <button
              key={place.label}
              type="button"
              onClick={() => selectPlace(place)}
              className="w-full min-h-[44px] px-3 rounded-xl hover:bg-[#0A192F] flex items-center gap-3 text-left text-sm text-[#E6F1FF] cursor-pointer"
            >
              <MapPin className="w-4 h-4 text-[#64FFDA] shrink-0" />
              <span>{place.label}</span>
            </button>
          ))}
        </Card>
      )}

      <div className="space-y-2">
        <div className="text-xs font-semibold text-[#8892B0]">Or tap map to pick exact point</div>
        <SafeMap className="h-56 w-full" onMapClick={handleMapPick} />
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
