// The site moved from pennoaks.org to pennoakscamp.org in December 2026, and the old address was
// then switched off: everything asked for on pennoaks.org gets the short "no longer in use"
// answer from app/gone/route.ts, with no forwarding. The new address is not affected.
const nextConfig = {
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/:path*',
          has: [{ type: 'host', value: 'pennoaks.org' }],
          destination: '/gone',
        },
      ],
    };
  },
};

export default nextConfig;
