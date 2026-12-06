'use client';

import { use } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../services/apiClient';
import { Card } from '../../../components/ui/Primitives';
import { SafeMap } from '../../../components/map/SafeMap';

export default function SharedTripPage({ params }) {
  const { token } = use(params);
  const shareQuery = useQuery({
    queryKey: ['share', token],
    queryFn: () => apiRequest(`/shares/${encodeURIComponent(token)}`),
    refetchInterval: 30000,
  });

  const data = shareQuery.data;

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <h1 className="text-xl font-bold text-[#E6F1FF]">Live shared trip</h1>
      {shareQuery.isLoading ? (
        <p className="text-sm text-[#8892B0]">Loading shared trip…</p>
      ) : shareQuery.isError ? (
        <Card>
          <p className="text-sm text-red-300">This shared trip has expired or ended.</p>
        </Card>
      ) : (
        <>
          <Card className="space-y-1">
            <div className="text-sm font-bold text-[#E6F1FF]">Destination: {data.destinationLabel}</div>
            <div className="text-xs text-[#8892B0]">
              Last seen: {data.lastSeenAt ? new Date(data.lastSeenAt).toLocaleTimeString() : 'Waiting for GPS…'}
            </div>
          </Card>
          {data.lastLat && data.lastLng && (
            <SafeMap
              className="h-72 w-full"
              center={{ lat: data.lastLat, lng: data.lastLng }}
              markers={[{ lat: data.lastLat, lng: data.lastLng, label: 'Traveller' }]}
            />
          )}
        </>
      )}
    </main>
  );
}
