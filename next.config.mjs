// The site moved from pennoaks.org to pennoakscamp.org in December 2026. Anyone who opens the old
// address is sent to the same page on the new one. Addresses under /api/ are left alone, so a form
// sent from a page that was already open still works, and a TV still showing the old address can
// see that the site was updated; it then reloads and follows the move.
const nextConfig = {
  async redirects() {
    return [
      {
        source: '/:path((?!api/).*)',
        has: [{ type: 'host', value: 'pennoaks.org' }],
        destination: 'https://pennoakscamp.org/:path',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
