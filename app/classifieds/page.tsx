import Link from 'next/link';
import { CATEGORIES, getBoard, visible, waiting } from '@/lib/board';
import { isStaff, myPosts } from '@/lib/auth';
import { Compose, Flash, PostItem, Shell, type Query } from '@/components/ui';

export const metadata = { title: 'Buy, sell, lost and found' };

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const [q, board, staff, mine] = await Promise.all([searchParams, getBoard(), isStaff(), myPosts()]);
  const kind = typeof q.kind === 'string' && q.kind in CATEGORIES ? q.kind : '';
  const all = visible(board, 'classifieds');
  const posts = kind ? all.filter((p) => p.category === kind) : all;
  // Posts waiting for approval show only to the person who posted them; staff review them on the admin page.
  const held = waiting(board);
  const myHeld = held.filter((p) => mine.has(p.id));
  return (
    <Shell current="/classifieds">
      <h1>Buy, sell, lost and found</h1>
      <Flash q={q} />
      <Compose section="classifieds" label="Post an item" staff={staff} open={Boolean(q.error)} />
      <p className="chips">
        <Link href="/classifieds" aria-current={kind ? undefined : 'true'}>
          Everything
        </Link>
        {Object.entries(CATEGORIES).map(([value, name]) => (
          <Link key={value} href={'/classifieds?kind=' + value} aria-current={kind === value ? 'true' : undefined}>
            {name}
          </Link>
        ))}
      </p>
      {staff && held.length > 0 && (
        <p className="flash">
          {held.length === 1 ? '1 post is' : held.length + ' posts are'} waiting for approval.{' '}
          <Link href="/admin#waiting">Review</Link>
        </p>
      )}
      {myHeld.map((p) => (
        <PostItem key={p.id} post={p} back="/classifieds" canRemove />
      ))}
      {posts.length === 0 && <p className="empty">Nothing here yet. Posts stay up for 45 days.</p>}
      {posts.map((p) => (
        <PostItem key={p.id} post={p} back="/classifieds" canRemove={staff || mine.has(p.id)} />
      ))}
    </Shell>
  );
}
