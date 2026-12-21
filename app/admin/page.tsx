import Link from 'next/link';
import type { ReactNode } from 'react';
import { CATEGORIES, getBoard, visible, waiting, when, type Board, type Post, type Rental, type Section } from '@/lib/board';
import { currentStaff, OWNER } from '@/lib/auth';
import { SITE } from '@/lib/contact';
import { getBookings, type Booking } from '@/lib/bookings';
import { mailReady } from '@/lib/mail';
import { StaffBookings } from '@/components/bookings';
import { Compose, Flash, PostItem, Remove, Shell, type Query } from '@/components/ui';
import './admin.css';

export const metadata = { title: 'Manage the board', robots: { index: false } };

const ROLES = { admin: 'Admin', moderator: 'Moderator' } as const;

// The tabs, in the order the jobs come up: what needs doing, the posts, then the pages that
// change a few times a season, then the things that are set once. The last value marks an admin-only tab.
const TABS = [
  ['summary', 'Home', false],
  ['posts', 'Posts', false],
  ['info', 'Camp info', true],
  ['rentals', 'Rentals', false],
  ['settings', 'Settings', false],
] as const;
type Tab = (typeof TABS)[number][0];
// Tabs that used to exist. Old links and bookmarks land on the part of Settings that replaced them.
const MOVED: Record<string, string> = { tv: 'tv', accounts: 'accounts' };

const KINDS: Record<Section, string> = { announcements: 'Announcement', events: 'Event', classifieds: 'Buy & sell' };
const ADD: [Section, string][] = [
  ['announcements', 'Add an announcement'],
  ['events', 'Add an event'],
  ['classifieds', 'Add a Buy & sell post'],
];

const optional = <span className="opt">optional</span>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || '';
const count = (n: number, word: string) => n + ' ' + word + (n === 1 ? '' : 's');
const adminEmailCount = (board: Board) =>
  [board.settings.ownerEmail, ...board.accounts.filter((a) => a.role === 'admin').map((a) => a.email)].filter(Boolean).length;

// Every admin form names its tab (and the filter or folded part it sits in), so the answer comes back to the same spot.
function Act({
  tab,
  action,
  id,
  show,
  open,
  className = 'panel',
  children,
}: {
  tab: Tab;
  action?: string;
  id?: string;
  show?: string;
  open?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <form method="post" action="/api/admin" className={className}>
      {action && <input type="hidden" name="action" value={action} />}
      {id && <input type="hidden" name="id" value={id} />}
      {tab !== 'summary' && <input type="hidden" name="tab" value={tab} />}
      {show && <input type="hidden" name="show" value={show} />}
      {open && <input type="hidden" name="open" value={open} />}
      {children}
    </form>
  );
}

// One line that opens to show its form. `hint` is how things stand now, so most visits need no click at all.
function Fold({
  title,
  hint,
  open,
  add,
  alert,
  children,
}: {
  title: string;
  hint?: string;
  open?: boolean;
  add?: boolean;
  alert?: boolean;
  children: ReactNode;
}) {
  return (
    <details className={'adm-fold' + (add ? ' adm-add' : '') + (alert ? ' adm-alert' : '')} open={open}>
      <summary>
        <b>{title}</b>
        {hint && <span>{hint}</span>}
      </summary>
      {children}
    </details>
  );
}

// The red number on a tab. Nothing shows when the count is zero.
function Badge({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="adm-badge" aria-label={n + ' to look at'}>
      {n}
    </span>
  );
}

// What needs a look. Each line becomes a red number on its tab and a line under "To do" on Home.
// Only real problems count: an optional box left empty (a rental with no calendar link) does not.
type Need = { tab: Tab; count: number; text: string; href: string };
function attention(board: Board, held: Post[], bookings: (Booking[] | null)[], admin: boolean): Need[] {
  const needs: Need[] = [];
  if (held.length) needs.push({ tab: 'posts', count: held.length, text: count(held.length, 'post') + ' waiting for approval', href: '#waiting' });
  const broken = board.rentals.filter((r, i) => r.calendar && bookings[i] === null).length;
  if (broken) {
    needs.push({ tab: 'rentals', count: broken, text: count(broken, 'Vrbo calendar') + (broken === 1 ? ' is' : ' are') + ' not loading', href: '/admin?tab=rentals' });
  }
  if (admin) {
    const empty = board.info.filter((s) => !s.body.trim()).length;
    if (empty) {
      needs.push({ tab: 'info', count: empty, text: count(empty, 'camp info section') + (empty === 1 ? ' has' : ' have') + ' no text', href: '/admin?tab=info' });
    }
    const href = '/admin?tab=settings&open=accounts';
    if (!mailReady()) needs.push({ tab: 'settings', count: 1, text: 'Approval emails are off: email is not connected', href });
    else if (!adminEmailCount(board)) needs.push({ tab: 'settings', count: 1, text: 'Approval emails have nowhere to go: no admin has an address', href });
  }
  return needs;
}

function RentalFields({ rental }: { rental?: Rental }) {
  return (
    <>
      <label>
        Name of the rental
        <input name="title" required maxLength={80} defaultValue={rental?.title} placeholder="Lakeside camper, site 12" />
      </label>
      <label>
        Vrbo web address
        <input
          name="url"
          required
          maxLength={500}
          defaultValue={rental?.url}
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="https://www.vrbo.com/1234567"
        />
      </label>
      <label>
        <span>At a glance {optional}</span>
        <input name="note" maxLength={80} defaultValue={rental?.note} placeholder="Sleeps 6, from $120 a night" />
      </label>
      <label>
        <span>Details {optional}</span>
        <textarea name="body" rows={4} maxLength={1500} defaultValue={rental?.body} />
      </label>
      <label>
        <span>Vrbo calendar link {optional}</span>
        <input
          name="calendar"
          maxLength={600}
          defaultValue={rental?.calendar}
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="Paste the Export calendar link from Vrbo"
        />
      </label>
      <p className="note">
        With the link, this site shows the rental&apos;s booked dates. In Vrbo, open the listing, then Calendar, Settings,
        Availability, Calendar sync, Connect calendars, Export calendar, Copy URL.
      </p>
    </>
  );
}

// A post as one row: what it is, who posted it, and its buttons. `list` is the page the buttons come back to.
function PostRow({ post, list, tab, show }: { post: Post; list: string; tab: Tab; show?: string }) {
  return (
    <div className="adm-row">
      <div>
        <Link href={'/' + post.section + '#p-' + post.id}>{post.title}</Link>
        <p className="note">
          <span className="adm-kind">{KINDS[post.section]}</span>
          {post.pending && <span className="tag tag-wait">Waiting for approval</span>}
          <span>
            {post.byAdmin ? 'Staff' : post.name}
            {post.lot && ', Lot ' + post.lot}, {when(post.createdAt)}
          </span>
        </p>
      </div>
      <div className="adm-buttons">
        {post.pending && (
          <Act tab={tab} action="post-approve" id={post.id} show={show} className="">
            <button type="submit">Approve</button>
          </Act>
        )}
        <Link href={'/admin?tab=posts' + (show ? '&show=' + show : '') + '&edit=' + post.id + '#e-' + post.id}>Edit</Link>
        <Remove id={post.id} back={list} label="Delete" />
      </div>
    </div>
  );
}

// The form that changes a post in place. It only asks for what that kind of post has.
function EditPost({ post, show }: { post: Post; show?: string }) {
  const event = post.section === 'events';
  const item = post.section === 'classifieds';
  return (
    <Act tab="posts" action="post-edit" id={post.id} show={show} className="adm-form adm-edit">
      {item && (
        <label>
          Kind of post
          <select name="category" required defaultValue={post.category}>
            {Object.entries(CATEGORIES).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        {event ? 'What is happening' : item ? 'What it is' : 'Headline'}
        <input name="title" required maxLength={80} defaultValue={post.title} />
      </label>
      {event && (
        <div className="pair">
          <label>
            Date
            <input type="date" name="date" required defaultValue={post.date} />
          </label>
          <label>
            <span>Time {optional}</span>
            <input type="time" name="time" defaultValue={post.time} />
          </label>
        </div>
      )}
      {event && (
        <label>
          <span>Where {optional}</span>
          <input name="place" maxLength={80} defaultValue={post.place} />
        </label>
      )}
      <label>
        <span>Details {event && optional}</span>
        <textarea name="body" rows={4} maxLength={1500} required={!event} defaultValue={post.body} />
      </label>
      {item && (
        <div className="pair">
          <label>
            <span>Price {optional}</span>
            <input name="price" maxLength={30} defaultValue={post.price} />
          </label>
          <label>
            <span>How to reach them {optional}</span>
            <input name="contact" maxLength={60} defaultValue={post.contact} placeholder="Site 12, 814-555-0100" />
          </label>
        </div>
      )}
      {!event && !item && (
        <label>
          <span>Lot number {optional}</span>
          <input name="lot" maxLength={10} defaultValue={post.lot} />
        </label>
      )}
      <div className="actions">
        <button type="submit">Save changes</button>
        <Link href={'/admin?tab=posts' + (show ? '&show=' + show : '')}>Cancel</Link>
      </div>
    </Act>
  );
}

// Posts from campers that are hidden until staff approve them.
function Waiting({ held, back, tab }: { held: Post[]; back: string; tab: Tab }) {
  return (
    <>
      {held.map((p) => (
        <div key={p.id} className="held">
          <PostItem post={p} back={back} />
          <div className="actions">
            <Act tab={tab} action="post-approve" id={p.id} className="">
              <button type="submit">Approve</button>
            </Act>
            <Remove id={p.id} back={back} label="Reject and delete" />
          </div>
        </div>
      ))}
    </>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const [q, me] = await Promise.all([searchParams, currentStaff()]);
  if (!me) {
    return (
      <Shell current="/admin">
        <h1>Manage the board</h1>
        <Flash q={q} />
        <form method="post" action="/api/admin" className="panel">
          <input type="hidden" name="action" value="login" />
          <label>
            Username
            <input name="username" required maxLength={24} autoComplete="username" autoCapitalize="none" autoCorrect="off" />
          </label>
          <label>
            Password
            <input type="password" name="password" required maxLength={100} autoComplete="current-password" />
          </label>
          <button type="submit">Sign in</button>
        </form>
      </Shell>
    );
  }

  const board = await getBoard();
  const admin = me.role === 'admin';
  const tabs = TABS.filter(([, , adminOnly]) => admin || !adminOnly);
  const asked = one(q.tab);
  const tab: Tab = tabs.find(([key]) => key === (asked in MOVED ? 'settings' : asked))?.[0] || 'summary';
  const posts = [...board.posts].sort((a, b) => b.createdAt - a.createdAt);
  const held = waiting(board);
  const opened = one(q.open) || MOVED[asked] || '';
  const show = one(q.show) in KINDS ? one(q.show) : '';
  const bookings = await Promise.all(board.rentals.map((r) => getBookings(r.calendar)));
  const needs = attention(board, held, bookings, admin);
  const total = needs.reduce((sum, n) => sum + n.count, 0);
  // After a delete, the message carries an Undo for the post that just went.
  // Only a delete from the last minute counts, so a stale page never offers to undo an older one.
  const newestGone = q.removed ? board.trash?.[0] : undefined;
  const last = newestGone && Date.now() - newestGone.at < 60_000 ? newestGone : undefined;

  return (
    <Shell current="/admin">
      <div className="adm-head">
        <h1>Manage the board</h1>
        <form method="post" action="/api/admin" className="adm-me">
          <input type="hidden" name="action" value="logout" />
          <span>
            {me.username}, {ROLES[me.role]}
          </span>
          <button type="submit" className="quiet">
            Sign out
          </button>
        </form>
      </div>
      <nav className="adm-tabs" aria-label="Admin sections">
        {tabs.map(([key, label]) => (
          <Link key={key} href={key === 'summary' ? '/admin' : '/admin?tab=' + key} aria-current={key === tab ? 'page' : undefined}>
            {label}
            <Badge n={key === 'summary' ? total : needs.filter((n) => n.tab === key).reduce((sum, n) => sum + n.count, 0)} />
          </Link>
        ))}
      </nav>
      {last ? (
        <div className="flash adm-undo" role="status">
          <span>Deleted &ldquo;{last.post.title}&rdquo;.</span>
          <Act tab={tab} action="post-restore" id={last.post.id} show={show} className="">
            <button type="submit">Undo</button>
          </Act>
        </div>
      ) : (
        <Flash q={q} />
      )}
      {q.error === 'calendar' && (
        <p className="flash flash-error" role="status">
          That is not a Vrbo calendar link. In Vrbo, use Export calendar, copy the link it gives you, and paste it in.
        </p>
      )}

      {tab === 'summary' && <Home board={board} posts={posts} held={held} needs={needs} />}
      {tab === 'posts' && <Posts board={board} posts={posts} held={held} show={show} add={one(q.add)} editing={one(q.edit)} />}
      {tab === 'info' && <Info board={board} opened={opened} />}
      {tab === 'rentals' && <Rentals board={board} opened={opened} bookings={bookings} />}
      {tab === 'settings' && <Settings board={board} admin={admin} meId={me.id} opened={opened} needs={needs} />}
    </Shell>
  );
}

// The first screen answers three questions in order: is anything waiting on me, what do I want to add,
// and what is on the board right now.
function Home({ board, posts, held, needs }: { board: Board; posts: Post[]; held: Post[]; needs: Need[] }) {
  // Waiting posts are handled right here, so they are left out of "Newest posts".
  const newest = posts.filter((p) => !p.pending);
  const others = needs.filter((n) => n.tab !== 'posts');
  const waitingIn = (s: Section) => held.filter((p) => p.section === s).length;
  // Each tile: how many are on the board, what they are, where the list is, and how many more are waiting.
  const tiles: [number, string, string, number][] = [
    [visible(board, 'announcements').length, 'Announcements', '/admin?tab=posts&show=announcements', waitingIn('announcements')],
    [visible(board, 'events').length, 'Events coming up', '/admin?tab=posts&show=events', waitingIn('events')],
    [visible(board, 'classifieds').length, 'Buy & sell posts', '/admin?tab=posts&show=classifieds', waitingIn('classifieds')],
    [board.rentals.length, 'Vrbo rentals', '/admin?tab=rentals', 0],
  ];
  return (
    <>
      {needs.length === 0 ? (
        <p className="adm-clear">All caught up. Nothing is waiting for you.</p>
      ) : (
        <section className="adm-todo" id="waiting">
          <h2>To do</h2>
          {held.length > 0 && (
            <>
              <p>
                {count(held.length, 'post')} from {held.length === 1 ? 'a camper is' : 'campers are'} hidden until you approve{' '}
                {held.length === 1 ? 'it' : 'them'}.
              </p>
              <Waiting held={held} back="/admin" tab="summary" />
            </>
          )}
          {others.length > 0 && (
            <ul>
              {others.map((n) => (
                <li key={n.text}>
                  <Badge n={n.count} />
                  <Link href={n.href}>{n.text}</Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="adm-quick">
        {ADD.map(([section, label]) => (
          <Link key={section} href={'/admin?tab=posts&add=' + section} className="button">
            {label}
          </Link>
        ))}
      </div>

      <h2>On the board now</h2>
      <div className="adm-tiles">
        {tiles.map(([n, label, href, more]) => (
          <a key={label} href={href} className="adm-tile">
            <b>{n}</b>
            {label}
            {more > 0 && (
              <span className="adm-more">
                <Badge n={more} /> waiting
              </span>
            )}
          </a>
        ))}
      </div>

      <h2>Newest posts</h2>
      {newest.length === 0 && <p className="empty">No posts yet.</p>}
      <div className="adm-posts">
        {newest.slice(0, 5).map((p) => (
          <PostRow key={p.id} post={p} list="/admin" tab="summary" />
        ))}
      </div>
      <p className="adm-links">
        {newest.length > 5 && <Link href="/admin?tab=posts">See all {posts.length} posts</Link>}
        <a href="/tv" target="_blank" rel="noopener">
          Open the TV board
        </a>
        <Link href="/">View the site</Link>
      </p>
    </>
  );
}

// Every post in one list: Add at the top, Edit and Delete on each row, and the last week's deletes at the bottom.
function Posts({ board, posts, held, show, add, editing }: { board: Board; posts: Post[]; held: Post[]; show: string; add: string; editing: string }) {
  const list = show ? posts.filter((p) => p.section === show) : posts;
  const back = '/admin?tab=posts' + (show ? '&show=' + show : '');
  // Each filter: its key, its name, how many posts it holds, and how many of those are waiting for approval.
  const filters: [string, string, number, number][] = [
    ['', 'All', posts.length, held.length],
    ...(Object.keys(KINDS) as Section[]).map((s): [string, string, number, number] => [
      s,
      KINDS[s] + (s === 'classifieds' ? '' : 's'),
      posts.filter((p) => p.section === s).length,
      held.filter((p) => p.section === s).length,
    ]),
  ];
  const trash = board.trash || [];
  return (
    <>
      <h2>Add a post</h2>
      {ADD.map(([s, label]) => (
        <Compose key={s} section={s} label={label} open={add === s} staff back="admin" />
      ))}

      {held.length > 0 && (
        <>
          <h2 id="waiting">Waiting for approval</h2>
          <p>These posts from campers stay hidden until you approve them.</p>
          <Waiting held={held} back="/admin?tab=posts" tab="posts" />
        </>
      )}

      <h2>All posts</h2>
      <div className="adm-filters">
        {filters.map(([key, label, n, more]) => (
          <Link key={label} href={'/admin?tab=posts' + (key ? '&show=' + key : '')} aria-current={show === key ? 'true' : undefined}>
            {label} <span>{n}</span>
            <Badge n={more} />
          </Link>
        ))}
      </div>
      {list.length === 0 && <p className="empty">Nothing here yet.</p>}
      <div className="adm-posts">
        {list.map((p) =>
          p.id === editing ? (
            <div key={p.id} id={'e-' + p.id} className="adm-editing">
              <PostRow post={p} list={back} tab="posts" show={show} />
              <EditPost post={p} show={show} />
            </div>
          ) : (
            <PostRow key={p.id} post={p} list={back} tab="posts" show={show} />
          ),
        )}
      </div>

      {trash.length > 0 && (
        <Fold title="Deleted in the last week" hint={count(trash.length, 'post')}>
          <div className="adm-form">
            <p className="note">Posts that staff delete are kept here for 7 days, then they are gone for good.</p>
            <div className="adm-posts">
              {trash.map(({ post, at }) => (
                <div key={post.id} className="adm-row">
                  <div>
                    <b>{post.title}</b>
                    <p className="note">
                      <span className="adm-kind">{KINDS[post.section]}</span>
                      <span>
                        {post.byAdmin ? 'Staff' : post.name}, deleted {when(at)}
                      </span>
                    </p>
                  </div>
                  <div className="adm-buttons">
                    <Act tab="posts" action="post-restore" id={post.id} show={show} className="">
                      <button type="submit">Put back</button>
                    </Act>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Fold>
      )}
    </>
  );
}

function Info({ board, opened }: { board: Board; opened: string }) {
  return (
    <>
      <h2>Camp info sections</h2>
      <p>
        These show on the <Link href="/info">Camp info</Link> page. Click a section to change or delete it.
      </p>
      {board.info.map((s) => (
        <Fold
          key={s.id}
          title={s.title}
          hint={s.body.trim() ? count(s.body.split(/\s+/).filter(Boolean).length, 'word') : 'No text yet'}
          alert={!s.body.trim()}
          open={opened === s.id}
        >
          <Act tab="info" id={s.id} className="adm-form">
            <label>
              Section title
              <input name="title" required maxLength={60} defaultValue={s.title} />
            </label>
            <label>
              Text
              <textarea name="body" rows={6} maxLength={4000} defaultValue={s.body} />
            </label>
            <div className="actions">
              <button type="submit" name="action" value="info-save">
                Save section
              </button>
              <button type="submit" name="action" value="info-delete" className="quiet" formNoValidate>
                Delete section
              </button>
            </div>
          </Act>
        </Fold>
      ))}
      <Fold title="Add a section" add>
        <Act tab="info" action="info-save" className="adm-form">
          <label>
            New section title
            <input name="title" required maxLength={60} placeholder="Quiet hours, Wi-Fi, Season dates" />
          </label>
          <label>
            Text
            <textarea name="body" rows={4} maxLength={4000} />
          </label>
          <button type="submit">Add section</button>
        </Act>
      </Fold>
    </>
  );
}

function Rentals({ board, opened, bookings }: { board: Board; opened: string; bookings: (Booking[] | null)[] }) {
  return (
    <>
      <h2>Vrbo rentals</h2>
      <p>
        These show on the <Link href="/rentals">Vrbo rentals</Link> page. Click a rental to change it, delete it, or see its
        bookings.
      </p>
      {board.rentals.length === 0 && <p className="empty">No rentals listed yet.</p>}
      {board.rentals.map((r, i) => {
        const stays = bookings[i];
        const broken = Boolean(r.calendar) && stays === null;
        const hint = !r.calendar ? 'No calendar link' : stays === null ? 'Calendar not loading' : count(stays.length, 'booking') + ' coming up';
        return (
          <Fold key={r.id} title={r.title} hint={hint} alert={broken} open={opened === r.id}>
            <Act tab="rentals" id={r.id} className="adm-form">
              <RentalFields rental={r} />
              <div className="actions">
                <button type="submit" name="action" value="rental-save">
                  Save rental
                </button>
                <button type="submit" name="action" value="rental-delete" className="quiet" formNoValidate>
                  Delete rental
                </button>
              </div>
            </Act>
            <div className="adm-form">
              <h3>Bookings</h3>
              <p className="note">Read from the Vrbo calendar link and checked every 30 minutes. Visitors see the dates only.</p>
              <StaffBookings list={stays} linked={Boolean(r.calendar)} />
            </div>
          </Fold>
        );
      })}
      <Fold title="Add a rental" add>
        <Act tab="rentals" action="rental-save" className="adm-form">
          <p className="note">Open the listing on Vrbo, copy its web address, and paste it here.</p>
          <RentalFields />
          <button type="submit">Add rental</button>
        </Act>
      </Fold>
    </>
  );
}

// The things that are set once and then left alone. Each line shows how it stands now and opens to change it.
function Settings({ board, admin, meId, opened, needs }: { board: Board; admin: boolean; meId: string; opened: string; needs: Need[] }) {
  const wifi = board.settings.wifi;
  const emails = adminEmailCount(board);
  const mailProblem = needs.some((n) => n.tab === 'settings');
  const mailState = !mailReady() ? 'email is not connected' : emails ? 'emails go to ' + (emails === 1 ? '1 address' : emails + ' addresses') : 'no email address saved';
  // The owner sign-in first, then every account. Approval emails go to admins only.
  const people = [
    { id: OWNER.id, username: OWNER.username, role: 'admin' as const, email: board.settings.ownerEmail, note: 'signs in with the owner passcode' },
    ...board.accounts.map((a) => ({ ...a, note: 'added ' + when(a.createdAt) })),
  ];
  return (
    <>
      <h2>Settings</h2>
      {admin && (
        <Fold title="Who can post announcements" hint={board.settings.openAnnouncements ? 'Campers and staff' : 'Staff only'} open={opened === 'announce'}>
          <Act tab="settings" action="settings" open="announce" className="adm-form">
            <label className="check">
              <input type="checkbox" name="openAnnouncements" defaultChecked={board.settings.openAnnouncements} />
              Let campers post announcements. Their posts still wait for your approval. When this is off, only admins and
              moderators can post announcements.
            </label>
            <button type="submit">Save setting</button>
          </Act>
        </Fold>
      )}

      <Fold
        title={admin ? 'TV board and Wi-Fi code' : 'TV board'}
        hint={admin ? (wifi ? 'Wi-Fi code showing for "' + wifi.name + '"' : 'Wi-Fi code off') : undefined}
        open={opened === 'tv'}
      >
        <div className="adm-form">
          <p className="note">
            The big-screen version of the board: announcements, events, Buy &amp; sell and the weather. It refreshes itself, so
            it can stay open on a TV all day.
          </p>
          <a className="button" href="/tv" target="_blank" rel="noopener">
            Open the TV board
          </a>
          <p className="tv-link">
            <a href="/tv?test=20" target="_blank" rel="noopener">
              Open it with 20 test announcements
            </a>{' '}
            to see a full column scroll. The test posts show only on that screen and are not saved.
          </p>
          <label className="tv-link">
            Address to type into the TV&apos;s browser
            <input readOnly value={SITE + '/tv'} />
          </label>
        </div>
        {admin && (
          <Act tab="settings" action="wifi-save" open="tv" className="adm-form">
            <h3>Wi-Fi code on the TV board</h3>
            <p className="note">
              Type the camp Wi-Fi name and password exactly as they are, capitals included. The TV board then shows a code that
              phones scan to join. Anyone who can see the TV board, on the TV or at its web address, can scan it. Clear the
              name and save to take the code off.
            </p>
            <label>
              Wi-Fi name
              <input name="name" maxLength={32} defaultValue={wifi?.name} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            </label>
            <label>
              <span>Wi-Fi password {optional}</span>
              <input name="password" maxLength={63} defaultValue={wifi?.password} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            </label>
            <button type="submit">Save Wi-Fi</button>
          </Act>
        )}
      </Fold>

      {admin && (
        <Fold
          title="Accounts and approval emails"
          hint={count(people.length, 'account') + ', ' + mailState}
          alert={mailProblem}
          open={opened === 'accounts'}
        >
          <div className="adm-form">
            <p className="note">
              Admins can do everything here. Moderators can approve, add, edit and delete posts and look after rentals. When
              a camper posts anything, an email goes to every admin with an address below.
            </p>
            {!mailReady() && (
              <p className="flash flash-error">Email is not connected yet, so no messages go out. Posts still wait on the Home tab.</p>
            )}
            {people.map((a) => (
              <div key={a.id} className="adm-person">
                <div className="adm-person-head">
                  <p>
                    <b>{a.username}</b>
                    <span className="note">
                      {ROLES[a.role]}, {a.note}
                    </span>
                  </p>
                  {a.id !== OWNER.id && a.id !== meId && (
                    <Act tab="settings" action="account-delete" id={a.id} open="accounts" className="remove">
                      <button type="submit" className="quiet">
                        Delete account
                      </button>
                    </Act>
                  )}
                </div>
                {a.role === 'admin' && (
                  <Act tab="settings" action="email-save" id={a.id} open="accounts" className="adm-inline">
                    <label>
                      Approval emails go to
                      <input
                        type="email"
                        name="email"
                        maxLength={120}
                        defaultValue={a.email}
                        autoComplete="off"
                        autoCapitalize="none"
                        autoCorrect="off"
                        placeholder="No address. Type one to get emails"
                      />
                    </label>
                    <button type="submit">Save email</button>
                  </Act>
                )}
              </div>
            ))}
            <Fold title="Add an account" add>
              <Act tab="settings" action="account-add" open="accounts" className="adm-form">
                <label>
                  New username
                  <input name="username" required minLength={3} maxLength={24} autoComplete="off" autoCapitalize="none" autoCorrect="off" />
                </label>
                <label>
                  Password, 8 characters or more
                  <input type="password" name="password" required minLength={8} maxLength={100} autoComplete="new-password" />
                </label>
                <label>
                  Role
                  <select name="role" defaultValue="moderator">
                    <option value="moderator">Moderator</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>
                <label>
                  <span>Email {optional}</span>
                  <input
                    type="email"
                    name="email"
                    maxLength={120}
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    placeholder="Admins get approval emails here"
                  />
                </label>
                <button type="submit">Add account</button>
              </Act>
            </Fold>
            <Act tab="settings" action="email-test" open="accounts" className="adm-test">
              <button type="submit">Send a test email</button>
              <p className="note">Sends a short test message to every address above.</p>
            </Act>
          </div>
        </Fold>
      )}

      {meId !== OWNER.id && (
        <Fold title="Change your password" open={opened === 'password'}>
          <Act tab="settings" action="password" open="password" className="adm-form">
            <label>
              Current password
              <input type="password" name="current" required maxLength={100} autoComplete="current-password" />
            </label>
            <label>
              New password, 8 characters or more
              <input type="password" name="next" required minLength={8} maxLength={100} autoComplete="new-password" />
            </label>
            <button type="submit">Change password</button>
          </Act>
        </Fold>
      )}
    </>
  );
}
