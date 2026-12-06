'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiRequest } from '../../services/apiClient';
import { Button, Card } from '../../components/ui/Primitives';

export default function AdminPage() {
  const queryClient = useQueryClient();
  const [password, setPassword] = useState('');
  const [authed, setAuthed] = useState(false);

  const reportsQuery = useQuery({
    queryKey: ['admin-reports'],
    enabled: authed,
    queryFn: () => apiRequest('/admin/reports'),
  });

  const loginMutation = useMutation({
    mutationFn: () => apiRequest('/admin/session', { method: 'POST', body: { password } }),
    onSuccess: () => {
      setAuthed(true);
      toast.success('Signed in as admin.');
    },
    onError: (err) => toast.error(err.message || 'Invalid password.'),
  });

  const moderateMutation = useMutation({
    mutationFn: ({ id, status }) =>
      apiRequest(`/admin/reports/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-reports'] }),
  });

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <h1 className="text-xl font-bold text-[#E6F1FF]">Admin Moderation</h1>

      {!authed ? (
        <Card className="space-y-3">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Admin password"
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#0A192F] border border-[#8892B0]/25 text-sm text-[#E6F1FF]"
          />
          <Button className="w-full" onClick={() => loginMutation.mutate()}>
            Sign in
          </Button>
        </Card>
      ) : (
        <div className="space-y-3">
          {(reportsQuery.data?.reports || []).map((r) => (
            <Card key={r.id} className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-[#E6F1FF]">{r.kind} ({r.status})</div>
                <div className="text-xs text-[#8892B0]">{r.description || 'No description'}</div>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => moderateMutation.mutate({ id: r.id, status: 'confirmed' })}>
                  Confirm
                </Button>
                <Button variant="danger" onClick={() => moderateMutation.mutate({ id: r.id, status: 'removed' })}>
                  Remove
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
