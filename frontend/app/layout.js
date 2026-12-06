import { Urbanist } from 'next/font/google';
import './globals.css';
import { Providers } from '../components/layout/Providers';

const urbanist = Urbanist({
  subsets: ['latin'],
  variable: '--font-urbanist',
  display: 'swap',
});

export const metadata = {
  title: 'Safe Travel — Whole-Journey Safety & Route Planner',
  description:
    'Mobile-first journey planner with live traffic, weather risk scoring, official road advisories, and multi-stop support.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={urbanist.variable} suppressHydrationWarning>
      <body className="min-h-dvh bg-[#0A192F] text-[#E6F1FF] antialiased selection:bg-[#64FFDA]/20 selection:text-[#64FFDA]">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
