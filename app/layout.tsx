import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/zilla-slab/700.css';
import '@fontsource/atkinson-hyperlegible-next/400.css';
import '@fontsource/atkinson-hyperlegible-next/600.css';
import '@fontsource/atkinson-hyperlegible-next/700.css';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Penn Oaks Campground bulletin board', template: '%s | Penn Oaks Campground' },
  description: 'Announcements, events, camp info, and a buy, sell, lost and found board for Penn Oaks Campground.',
  // Kept out of search engines so the open posting forms are harder for spammers to find.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#22392e' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
