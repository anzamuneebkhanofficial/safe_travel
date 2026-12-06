'use client';

import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, PhoneCall, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '../../services/apiClient';
import { Button, Card } from '../../components/ui/Primitives';

export default function HelpPage() {
  const router = useRouter();
  const countryQuery = useQuery({
    queryKey: ['country', 'PK'],
    queryFn: () => apiRequest('/countries/PK'),
  });

  function handleShareLocation() {
    if (!navigator.geolocation) {
      toast.error('Geolocation not supported.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const url = `https://www.google.com/maps?q=${pos.coords.latitude},${pos.coords.longitude}`;
        await navigator.clipboard?.writeText(url);
        toast.success('Location link copied to clipboard.');
      },
      () => toast.error('Could not get GPS location.')
    );
  }

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <header className="flex items-center gap-3">
        <Button variant="secondary" onClick={() => router.back()} aria-label="Back">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold text-[#E6F1FF]">Emergency &amp; Roadside Help</h1>
          <p className="text-xs text-[#8892B0]">Pakistan verified emergency numbers</p>
        </div>
      </header>

      <Button className="w-full min-h-[48px]" onClick={handleShareLocation}>
        <Share2 className="w-4 h-4" /> Copy my current GPS location
      </Button>

      <Card className="space-y-3">
        <h2 className="text-sm font-semibold text-[#8892B0]">Emergency Numbers</h2>
        {(countryQuery.data?.emergencyNumbers || []).map((item) => (
          <a
            key={item.number}
            href={`tel:${item.number}`}
            className="flex items-center justify-between p-3 rounded-xl bg-[#0A192F] border border-[#8892B0]/20 hover:border-[#64FFDA]/50"
          >
            <span className="text-sm font-semibold text-[#E6F1FF]">{item.label}</span>
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#64FFDA]">
              <PhoneCall className="w-4 h-4" /> {item.number}
            </span>
          </a>
        ))}
      </Card>
    </main>
  );
}
