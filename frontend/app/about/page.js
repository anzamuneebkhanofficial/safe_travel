import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Card } from '../../components/ui/Primitives';

export default function AboutPage() {
  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-6 space-y-5">
      <header className="flex items-center gap-3">
        <Link
          href="/plan"
          aria-label="Back to plan"
          className="min-h-[44px] min-w-[44px] rounded-full bg-[#172A45] flex items-center justify-center text-[#E6F1FF] border border-[#8892B0]/20"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <h1 className="text-xl font-bold text-[#E6F1FF]">Data sources, limits &amp; privacy</h1>
      </header>

      <Card className="space-y-2 text-sm text-[#8892B0]">
        <h2 className="text-base font-semibold text-[#E6F1FF]">Our promise</h2>
        <p>
          Every warning shows its source and data age. Missing weather or incident data is shown as{' '}
          <strong className="text-[#E6F1FF]">unknown</strong>, never as safe. No route is ever
          guaranteed completely safe.
        </p>
      </Card>

      <Card className="space-y-2 text-sm text-[#8892B0]">
        <h2 className="text-base font-semibold text-[#E6F1FF]">Providers &amp; Limits</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Maps, Places &amp; Routes: Google Maps Platform (daily spend limits enforced)</li>
          <li>Weather &amp; Air Quality: Google Weather &amp; Air Quality APIs (cached up to 1 hour)</li>
          <li>Official Advisories: Verified regional notices (e.g. NHMP Pakistan)</li>
        </ul>
      </Card>

      <Card className="space-y-2 text-sm text-[#8892B0]">
        <h2 className="text-base font-semibold text-[#E6F1FF]">Privacy</h2>
        <p>
          Safe Travel works without an account. Your GPS location is requested only when you tap to
          use it, and preferences/recents stay on your device.
        </p>
      </Card>
    </main>
  );
}
