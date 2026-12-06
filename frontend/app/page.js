import Link from 'next/link';
import { ShieldCheck, ArrowRight, Compass, CloudFog, Route } from 'lucide-react';

export default function WelcomePage() {
  return (
    <main className="min-h-dvh flex flex-col justify-between px-6 py-8 max-w-md mx-auto">
      <div className="space-y-6 pt-4">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#172A45] border border-[#64FFDA]/30 text-[#64FFDA] text-xs font-semibold">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          Safe Travel • Pakistan
        </div>

        <div className="space-y-3">
          <h1 className="text-4xl font-bold tracking-tight text-[#E6F1FF] leading-[1.12]">
            Plan safer journeys, not just faster ones.
          </h1>
          <p className="text-base text-[#8892B0] leading-relaxed">
            Compare routes with live traffic, fog and rain warnings, official road advisories, and up to 10 stops. Works without an account.
          </p>
        </div>

        <div className="grid gap-3 pt-2">
          <div className="bg-[#172A45] rounded-[16px] p-4 border border-[#8892B0]/20 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#0A192F] flex items-center justify-center shrink-0">
              <Route className="w-5 h-5 text-[#64FFDA]" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[#E6F1FF]">Fastest, Shortest, Safest, Balanced</div>
              <div className="text-xs text-[#8892B0] mt-0.5">Every warning shows its source and data age.</div>
            </div>
          </div>

          <div className="bg-[#172A45] rounded-[16px] p-4 border border-[#8892B0]/20 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#0A192F] flex items-center justify-center shrink-0">
              <CloudFog className="w-5 h-5 text-[#64FFDA]" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[#E6F1FF]">Honest about missing data</div>
              <div className="text-xs text-[#8892B0] mt-0.5">Unknown weather is never shown as safe.</div>
            </div>
          </div>

          <div className="bg-[#172A45] rounded-[16px] p-4 border border-[#8892B0]/20 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#0A192F] flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5 text-[#64FFDA]" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[#E6F1FF]">Your privacy first</div>
              <div className="text-xs text-[#8892B0] mt-0.5">Location is only asked when you tap to use it.</div>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4 pt-8 pb-4">
        <Link
          href="/plan"
          className="w-full min-h-[56px] p-1.5 rounded-full bg-[#64FFDA] text-[#0A192F] font-bold text-base flex items-center justify-between hover:opacity-95 transition-opacity"
        >
          <span className="w-11 h-11 rounded-full bg-[#0A192F] text-[#64FFDA] flex items-center justify-center shrink-0">
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="flex-1 text-center pr-11">Get Started</span>
        </Link>
        <div className="text-center">
          <Link href="/about" className="text-xs text-[#8892B0] hover:text-[#E6F1FF] underline">
            Data sources, limits &amp; privacy
          </Link>
        </div>
      </div>
    </main>
  );
}
