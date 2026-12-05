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
  // Added to an iPhone home screen, the board is called "Penn Oaks" and opens full screen like an app.
  appleWebApp: { capable: true, title: 'Penn Oaks', statusBarStyle: 'black-translucent' },
  // Older iPhones only go full screen when they see this exact tag.
  other: { 'apple-mobile-web-app-capable': 'yes' },
};

export const viewport: Viewport = { themeColor: '#22392e', viewportFit: 'cover' };

// Opened from the home screen there is no reload button. So when someone comes back to the board
// after five minutes away it reloads itself, unless they are signed in to manage it or writing a post.
const REFRESH =
  "(function(){var t=Date.now();document.addEventListener('visibilitychange',function(){" +
  "if(document.visibilityState!=='visible'||Date.now()-t<3e5)return;" +
  "if(!(navigator.standalone||matchMedia('(display-mode: standalone)').matches))return;" +
  "var a=document.activeElement;" +
  "if(location.pathname.indexOf('/admin')===0||document.querySelector('details.compose[open]')||(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))return;" +
  "location.reload()})})()";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <script dangerouslySetInnerHTML={{ __html: REFRESH }} />
      </body>
    </html>
  );
}
