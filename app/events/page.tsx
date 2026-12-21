import { dayParts, getBoard, visible, waiting, type Post } from '@/lib/board';
import { isStaff, myPosts } from '@/lib/auth';
import { Compose, EventItem, Flash, Shell, StaffWaiting, type Query } from '@/components/ui';

export const metadata = { title: 'Events' };

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const [q, board, staff, mine] = await Promise.all([searchParams, getBoard(), isStaff(), myPosts()]);
  const months = new Map<string, Post[]>();
  for (const p of visible(board, 'events')) {
    const month = dayParts(p.date!).month;
    months.set(month, [...(months.get(month) || []), p]);
  }
  // Events waiting for approval show only to the person who added them; staff review them on the admin page.
  const held = waiting(board).filter((p) => p.section === 'events');
  const myHeld = held.filter((p) => mine.has(p.id));
  return (
    <Shell current="/events">
      <h1>Events</h1>
      <Flash q={q} />
      <Compose section="events" label="Add an event" staff={staff} open={Boolean(q.error)} />
      {staff && <StaffWaiting n={held.length} />}
      {myHeld.map((p) => (
        <EventItem key={p.id} post={p} canRemove />
      ))}
      {months.size === 0 && <p className="empty">Nothing on the calendar yet. Add the first event above.</p>}
      {[...months].map(([month, posts]) => (
        <section key={month} className="month">
          <h2>{month}</h2>
          {posts.map((p) => (
            <EventItem key={p.id} post={p} canRemove={staff || mine.has(p.id)} />
          ))}
        </section>
      ))}
    </Shell>
  );
}
