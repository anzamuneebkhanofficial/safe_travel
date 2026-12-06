'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Map, Route, Compass, Bookmark, PhoneCall } from 'lucide-react';

const NAV_ITEMS = [
  { href: '/plan', label: 'Plan', icon: Map },
  { href: '/routes', label: 'Routes', icon: Route },
  { href: '/places', label: 'Explore', icon: Compass },
  { href: '/trips', label: 'Trips', icon: Bookmark },
  { href: '/help', label: 'Help', icon: PhoneCall },
];

export function BottomNav() {
  const pathname = usePathname();
  if (pathname === '/' || pathname.startsWith('/share/')) return null;

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 inset-x-0 z-40 bg-[#0A192F]/95 backdrop-blur-md border-t border-[#8892B0]/20"
    >
      <div className="max-w-2xl mx-auto flex items-center justify-around px-2 py-1.5">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={`min-h-[44px] min-w-[56px] px-2 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-[#64FFDA]' : 'text-[#8892B0] hover:text-[#E6F1FF]'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
