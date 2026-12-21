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
  const staff = await isStaff();
  if (!staff && !(await myPosts()).has(id)) return goTo(page + mark + 'error=denied');
  await mutate((b) => {
    const post = b.posts.find((p) => p.id === id);
    b.posts = b.posts.filter((p) => p.id !== id);
    // A post that staff delete is kept for a week so the delete can be undone from the admin page.
    // A camper removing their own post is final.
    if (post && staff) b.trash = [{ post, at: Date.now() }, ...(b.trash || [])];
  });
  return goTo(page + mark + 'removed=1');
}
