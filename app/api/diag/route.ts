// Temporary, read-only check of why saving the board fails. Never runs on the live site.
import { get, head } from '@vercel/blob';
import { mutate } from '@/lib/board';

export const dynamic = 'force-dynamic';
const KEY = 'board.json';
const PICK = ['etag', 'content-encoding', 'content-length', 'age', 'cache-control', 'last-modified', 'x-vercel-cache', 'vary'];

async function look(label: string, options: Record<string, unknown>) {
  try {
    const res = await get(KEY, { access: 'private', ...options } as Parameters<typeof get>[1]);
    if (!res) return { label, found: false };
    const text = res.stream ? await new Response(res.stream).text() : '';
    let posts = -1;
    let newest = 0;
    try {
      const b = JSON.parse(text);
      posts = b.posts.length;
      newest = Math.max(0, ...b.posts.map((p: { createdAt: number }) => p.createdAt));
    } catch {}
    const headers: Record<string, string | null> = {};
    for (const k of PICK) headers[k] = res.headers.get(k);
    return { label, status: res.statusCode, etag: res.blob.etag, length: text.length, posts, newest: new Date(newest).toISOString(), headers };
  } catch (err) {
    return { label, error: String(err) };
  }
}

export async function GET(req: Request) {
  if (process.env.VERCEL_ENV === 'production') return new Response('Not found', { status: 404 });
  const out: unknown[] = [];
  // ?save=1 runs the site's real save with no change, to prove a save goes through.
  if (new URL(req.url).searchParams.get('save') === '1') {
    try {
      const posts = await mutate((b) => b.posts.length);
      out.push({ label: 'save with no change', ok: true, posts });
    } catch (err) {
      out.push({ label: 'save with no change', ok: false, error: String(err) });
    }
  }
  try {
    const h = await head(KEY);
    out.push({ label: 'head', etag: h.etag, size: h.size, uploadedAt: h.uploadedAt, cacheControl: h.cacheControl });
  } catch (err) {
    out.push({ label: 'head', error: String(err) });
  }
  out.push(await look('get no cache', { useCache: false }));
  out.push(await look('get no cache, identity', { useCache: false, headers: { 'accept-encoding': 'identity' } }));
  out.push(await look('get default', {}));
  return Response.json({ env: process.env.VERCEL_ENV, node: process.version, out });
}
