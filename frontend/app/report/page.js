'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, AlertTriangle, ThumbsUp, ThumbsDown } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '../../services/apiClient';
import { Button, Card, Chip } from '../../components/ui/Primitives';

const KINDS = ['accident', 'traffic_block', 'road_closed', 'fog', 'flood', 'damaged_road'];

function getDeviceId() {
  let id = localStorage.getItem('safe-travel-device-id');
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('safe-travel-device-id', id);
  }
  return id;
}

export default function ReportPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [kind, setKind] = useState('traffic_block');

  const reportsQuery = useQuery({
    queryKey: ['reports'],
    queryFn: () => apiRequest('/reports'),
  });

  const submitMutation = useMutation({
    mutationFn: (coords) =>
      apiRequest('/reports', {
        method: 'POST',
        body: { kind, lat: coords.lat, lng: coords.lng, deviceId: getDeviceId() },
      }),
    onSuccess: () => {
      toast.success('Report submitted!');
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
    onError: (err) => toast.error(err.message || 'Could not submit report.'),
  });

  const voteMutation = useMutation({
    mutationFn: ({ id, vote }) =>
      apiRequest(`/reports/${id}/votes`, {
        method: 'POST',
        body: { vote, deviceId: getDeviceId() },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reports'] }),
    onError: (err) => toast.error(err.message || 'Vote failed.'),
  });

  function handleReport() {
    if (!navigator.geolocation) {
      submitMutation.mutate({ lat: 31.5204, lng: 74.3587 });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => submitMutation.mutate({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => submitMutation.mutate({ lat: 31.5204, lng: 74.3587 })
    );
  }

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <header className="flex items-center gap-3">
        <Button variant="secondary" onClick={() => router.back()} aria-label="Back">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold text-[#E6F1FF]">Road reports</h1>
          <p className="text-xs text-[#8892B0]">Report an incident or confirm nearby reports</p>
        </div>
      </header>

      <Card className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <Chip key={k} active={kind === k} onClick={() => setKind(k)}>
              {k.replace('_', ' ')}
            </Chip>
          ))}
        </div>
        <Button className="w-full min-h-[48px]" onClick={handleReport} disabled={submitMutation.isPending}>
          <AlertTriangle className="w-4 h-4" />
          {submitMutation.isPending ? 'Sending…' : 'Send report'}
        </Button>
      </Card>

      <div className="space-y-3">
        {(reportsQuery.data?.reports || []).map((r) => (
          <Card key={r.id} className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-[#E6F1FF] capitalize">
                {r.kind.replace('_', ' ')} • <span className="text-[#64FFDA]">{r.status}</span>
              </div>
              <div className="text-xs text-[#8892B0]">
                {new Date(r.createdAt).toLocaleTimeString()}
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={() => voteMutation.mutate({ id: r.id, vote: 'still_there' })}
              >
                <ThumbsUp className="w-3.5 h-3.5" /> {r.stillThereCount}
              </Button>
              <Button
                variant="secondary"
                onClick={() => voteMutation.mutate({ id: r.id, vote: 'gone' })}
              >
                <ThumbsDown className="w-3.5 h-3.5" /> {r.goneCount}
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </main>
  );
}
