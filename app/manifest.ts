import type { MetadataRoute } from 'next';

// Tells phones how to show the board once it is added to the home screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Penn Oaks Campground',
    short_name: 'Penn Oaks',
    description: 'Announcements, events, camp info, and a buy, sell, lost and found board for Penn Oaks Campground.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f4f6f1',
    theme_color: '#22392e',
    icons: [
      { src: '/icons/192', sizes: '192x192', type: 'image/png' },
      { src: '/icons/512', sizes: '512x512', type: 'image/png' },
    ],
  };
}
