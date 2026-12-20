import { mutate } from '@/lib/board';
import { clean, goTo, isStaff, myPosts, sameOrigin } from '@/lib/auth';

export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response('Bad request', { status: 400 });
  const f = await req.formData();
  const id = clean(f.get('id'), 20);
  const back = clean(f.get('back'), 60);
  const page = back.startsWith('/') && !back.startsWith('//') ? back : '/';
  // The way back can already carry a question mark, as the admin tabs do.
  const mark = page.includes('?') ? '&' : '?';
  if (!(await isStaff()) && !(await myPosts()).has(id)) return goTo(page + mark + 'error=denied');
  await mutate((b) => {
    b.posts = b.posts.filter((p) => p.id !== id);
  });
  return goTo(page + mark + 'removed=1');
}
