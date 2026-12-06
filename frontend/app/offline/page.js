import Link from 'next/link';
import { WifiOff } from 'lucide-react';
import { Button, Card } from '../../components/ui/Primitives';

export default function OfflinePage() {
  return (
    <main className="min-h-dvh max-w-md mx-auto px-4 py-10 space-y-5 text-center">
      <div className="w-14 h-14 rounded-full bg-amber-500/15 text-amber-300 flex items-center justify-center mx-auto">
        <WifiOff className="w-7 h-7" />
      </div>
      <h1 className="text-2xl font-bold text-[#E6F1FF]">You are offline</h1>
      <Card className="text-sm text-[#8892B0] text-left space-y-2">
        <p>Live traffic, route calculation, and weather updates are unavailable offline.</p>
        <p>Your saved preferences and recent places remain stored on this device.</p>
      </Card>
      <Link href="/plan">
        <Button className="w-full min-h-[48px]">Retry</Button>
      </Link>
    </main>
  );
}
