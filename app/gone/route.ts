// What the switched-off pennoaks.org address answers with (see next.config.mjs).
const gone = () =>
  new Response('This address is no longer in use.', {
    status: 410,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });

export const dynamic = 'force-dynamic';
export { gone as GET, gone as POST, gone as HEAD, gone as PUT, gone as PATCH, gone as DELETE };
