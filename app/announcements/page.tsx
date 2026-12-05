import { getBoard, visible } from '@/lib/board';
import { isStaff, myPosts } from '@/lib/auth';
import { Compose, Flash, PostItem, Shell, type Query } from '@/components/ui';

export const metadata = { title: 'Announcements' };

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const [q, board, staff, mine] = await Promise.all([searchParams, getBoard(), isStaff(), myPosts()]);
  const posts = visible(board, 'announcements');
  return (
    <Shell current="/announcements">
      <h1>Announcements</h1>
      <Flash q={q} />
      {(staff || board.settings.openAnnouncements) && (
        <Compose section="announcements" label="Post an announcement" staff={staff} open={Boolean(q.error)} />
      )}
      {posts.length === 0 && <p className="empty">No announcements right now.</p>}
      {posts.map((p) => (
        <PostItem key={p.id} post={p} back="/announcements" canRemove={staff || mine.has(p.id)} />
      ))}
    </Shell>
  );
}
