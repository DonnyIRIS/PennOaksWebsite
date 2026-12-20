import Link from 'next/link';
import type { ReactNode } from 'react';
import { getBoard, visible, waiting, when, type Board, type Post, type Rental, type Section } from '@/lib/board';
import { currentStaff, OWNER } from '@/lib/auth';
import { SITE } from '@/lib/contact';
import { getBookings, type Booking } from '@/lib/bookings';
import { mailReady } from '@/lib/mail';
import { StaffBookings } from '@/components/bookings';
import { Compose, Flash, PostItem, Remove, Shell, type Query } from '@/components/ui';
import './admin.css';

export const metadata = { title: 'Manage the board', robots: { index: false } };

const ROLES = { admin: 'Admin', moderator: 'Moderator' } as const;

// The tabs across the top. The last value marks a tab only admins get.
const TABS = [
  ['summary', 'Summary', false],
  ['posts', 'Posts', false],
  ['info', 'Camp info', true],
  ['rentals', 'Rentals', false],
  ['tv', 'TV board', false],
  ['accounts', 'Accounts', true],
  ['settings', 'Settings', false],
] as const;
type Tab = (typeof TABS)[number][0];

const KINDS: Record<Section, string> = { announcements: 'Announcement', events: 'Event', classifieds: 'Buy & sell' };
const ADD: [Section, string][] = [
  ['announcements', 'Add an announcement'],
  ['events', 'Add an event'],
  ['classifieds', 'Add a Buy & sell post'],
];

const optional = <span className="opt">optional</span>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || '';
const count = (n: number, word: string) => n + ' ' + word + (n === 1 ? '' : 's');

// Every admin form names its tab, so the answer comes back to the same tab.
function Act({
  tab,
  action,
  id,
  className = 'panel',
  children,
}: {
  tab: Tab;
  action?: string;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <form method="post" action="/api/admin" className={className}>
      {action && <input type="hidden" name="action" value={action} />}
      {id && <input type="hidden" name="id" value={id} />}
      {tab !== 'summary' && <input type="hidden" name="tab" value={tab} />}
      {children}
    </form>
  );
}

// One line of a list that opens to show its form.
function Fold({ title, hint, open, add, children }: { title: string; hint?: string; open?: boolean; add?: boolean; children: ReactNode }) {
  return (
    <details className={add ? 'adm-fold adm-add' : 'adm-fold'} open={open}>
      <summary>
        <b>{title}</b>
        {hint && <span>{hint}</span>}
      </summary>
      {children}
    </details>
  );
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

// A post as one row: what it is, who posted it, and its buttons.
function PostRow({ post, back, tab }: { post: Post; back: string; tab: Tab }) {
  return (
    <li>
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
          <Act tab={tab} action="post-approve" id={post.id} className="">
            <button type="submit">Approve</button>
          </Act>
        )}
        <Remove id={post.id} back={back} label="Delete" />
      </div>
    </li>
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
  const tab: Tab = tabs.find(([key]) => key === one(q.tab))?.[0] || 'summary';
  const posts = [...board.posts].sort((a, b) => b.createdAt - a.createdAt);
  const held = waiting(board);
  const opened = one(q.open);
  const bookings = await Promise.all(board.rentals.map((r) => getBookings(r.calendar)));
  const needs = attention(board, held, bookings, admin);
  const total = needs.reduce((sum, n) => sum + n.count, 0);

  return (
    <Shell current="/admin">
      <div className="adm-head">
        <h1>Manage the board</h1>
        <p className="note">
          {me.username}, {ROLES[me.role]}
        </p>
      </div>
      <nav className="adm-tabs" aria-label="Admin sections">
        {tabs.map(([key, label]) => (
          <Link key={key} href={key === 'summary' ? '/admin' : '/admin?tab=' + key} aria-current={key === tab ? 'page' : undefined}>
            {label}
            <Badge n={key === 'summary' ? total : needs.filter((n) => n.tab === key).reduce((sum, n) => sum + n.count, 0)} />
          </Link>
        ))}
      </nav>
      <Flash q={q} />
      {q.error === 'calendar' && (
        <p className="flash flash-error" role="status">
          That is not a Vrbo calendar link. In Vrbo, use Export calendar, copy the link it gives you, and paste it in.
        </p>
      )}

      {tab === 'summary' && <Summary board={board} admin={admin} posts={posts} held={held} needs={needs} />}
      {tab === 'posts' && <Posts posts={posts} held={held} show={one(q.show)} add={one(q.add)} />}
      {tab === 'info' && <Info board={board} opened={opened} />}
      {tab === 'rentals' && <Rentals board={board} opened={opened} bookings={bookings} />}
      {tab === 'tv' && <Tv board={board} admin={admin} />}
      {tab === 'accounts' && <Accounts board={board} meId={me.id} />}
      {tab === 'settings' && <Settings board={board} admin={admin} owner={me.id === OWNER.id} />}
    </Shell>
  );
}

// What needs a look, tab by tab. Each line becomes a red number on its tab and a line on the Summary.
// Only real problems count: an optional box left empty (a rental with no calendar link) does not.
type Need = { tab: Tab; count: number; text: string };
function attention(board: Board, held: Post[], bookings: (Booking[] | null)[], admin: boolean): Need[] {
  const needs: Need[] = [];
  if (held.length) needs.push({ tab: 'posts', count: held.length, text: count(held.length, 'post') + ' waiting for approval' });
  const broken = board.rentals.filter((r, i) => r.calendar && bookings[i] === null).length;
  if (broken) needs.push({ tab: 'rentals', count: broken, text: count(broken, 'Vrbo calendar') + (broken === 1 ? ' is' : ' are') + ' not loading' });
  if (admin) {
    const empty = board.info.filter((s) => !s.body.trim()).length;
    if (empty) needs.push({ tab: 'info', count: empty, text: count(empty, 'camp info section') + (empty === 1 ? ' has' : ' have') + ' no text' });
    const emails = [board.settings.ownerEmail, ...board.accounts.filter((a) => a.role === 'admin').map((a) => a.email)].filter(Boolean).length;
    if (!mailReady()) needs.push({ tab: 'accounts', count: 1, text: 'Approval emails are off: email is not connected' });
    else if (!emails) needs.push({ tab: 'accounts', count: 1, text: 'Approval emails have nowhere to go: no admin has an address' });
  }
  return needs;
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

// The first screen: what is on the board, what needs doing, and the quickest ways to add or delete.
function Summary({ board, admin, posts, held, needs }: { board: Board; admin: boolean; posts: Post[]; held: Post[]; needs: Need[] }) {
  const emails = [board.settings.ownerEmail, ...board.accounts.filter((a) => a.role === 'admin').map((a) => a.email)].filter(Boolean).length;
  const linked = board.rentals.filter((r) => r.calendar).length;
  // Waiting posts have their own list higher up, so they are left out of "Newest posts".
  const newest = posts.filter((p) => !p.pending);
  const tiles: [number, string, string][] = [
    [held.length, 'Waiting for approval', held.length ? '#waiting' : '/admin?tab=posts'],
    [visible(board, 'announcements').length, 'Announcements', '/admin?tab=posts&show=announcements'],
    [visible(board, 'events').length, 'Events coming up', '/admin?tab=posts&show=events'],
    [visible(board, 'classifieds').length, 'Buy & sell posts', '/admin?tab=posts&show=classifieds'],
    [board.rentals.length, 'Vrbo rentals', '/admin?tab=rentals'],
  ];
  if (admin) tiles.push([board.accounts.length + 1, 'Sign-in accounts', '/admin?tab=accounts']);
  // Each line: the setting, how it stands, whether that is the "on" state, and where to change it.
  const status: [string, string, boolean, string][] = [
    ['Announcements', board.settings.openAnnouncements ? 'Anyone can post' : 'Staff only', board.settings.openAnnouncements, 'settings'],
    [
      'Approval emails',
      !mailReady() ? 'Email is not connected' : emails ? 'Going to ' + (emails === 1 ? '1 address' : emails + ' addresses') : 'No address saved',
      mailReady() && emails > 0,
      'accounts',
    ],
    ['Wi-Fi code on the TV', board.settings.wifi ? 'Showing "' + board.settings.wifi.name + '"' : 'Off', Boolean(board.settings.wifi), 'tv'],
    [
      'Vrbo calendars',
      board.rentals.length ? linked + ' of ' + count(board.rentals.length, 'rental') + ' linked' : 'No rentals listed',
      board.rentals.length > 0 && linked === board.rentals.length,
      'rentals',
    ],
  ];
  return (
    <>
      {needs.length > 0 && (
        <div className="adm-needs">
          <h2>Needs a look</h2>
          <ul>
            {needs.map((n) => (
              <li key={n.tab + n.text}>
                <Badge n={n.count} />
                <Link href={n.tab === 'posts' ? '#waiting' : '/admin?tab=' + n.tab}>{n.text}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="adm-tiles">
        {tiles.map(([n, label, href]) => (
          <a key={label} href={href} className={label === 'Waiting for approval' && n > 0 ? 'adm-tile adm-tile-alert' : 'adm-tile'}>
            <b>{n}</b>
            {label}
          </a>
        ))}
      </div>

      <div className="adm-quick">
        {ADD.map(([section, label]) => (
          <Link key={section} href={'/admin?tab=posts&add=' + section} className="button">
            {label}
          </Link>
        ))}
      </div>

      {held.length > 0 && (
        <>
          <h2 id="waiting">Waiting for approval</h2>
          <p>These Buy &amp; sell posts from campers stay hidden until you approve them.</p>
          <Waiting held={held} back="/admin" tab="summary" />
        </>
      )}

      <h2>Settings at a glance</h2>
      <ul className="adm-status">
        {status
          .filter(([, , , where]) => admin || (where !== 'accounts' && where !== 'settings'))
          .map(([label, state, on, where]) => (
            <li key={label}>
              <span>{label}</span>
              <b className={on ? 'adm-on' : 'adm-off'}>{state}</b>
              <Link href={'/admin?tab=' + where}>Change</Link>
            </li>
          ))}
      </ul>

      <h2>Newest posts</h2>
      {newest.length === 0 && <p className="empty">No posts yet.</p>}
      <ul className="adm-posts">
        {newest.slice(0, 5).map((p) => (
          <PostRow key={p.id} post={p} back="/admin" tab="summary" />
        ))}
      </ul>
      {posts.length > 5 && (
        <p>
          <Link href="/admin?tab=posts">See all {posts.length} posts</Link>
        </p>
      )}
    </>
  );
}

// Every post in one list, with Add at the top and Delete on each row.
function Posts({ posts, held, show, add }: { posts: Post[]; held: Post[]; show: string; add: string }) {
  const section = show in KINDS ? (show as Section) : undefined;
  const list = section ? posts.filter((p) => p.section === section) : posts;
  const back = '/admin?tab=posts' + (section ? '&show=' + section : '');
  const filters: [string, string, number][] = [
    ['', 'All', posts.length],
    ...(Object.keys(KINDS) as Section[]).map((s): [string, string, number] => [s, KINDS[s] + (s === 'classifieds' ? '' : 's'), posts.filter((p) => p.section === s).length]),
  ];
  return (
    <>
      <h2>Add a post</h2>
      <p>Posts you add here go straight onto the board and the TV.</p>
      {ADD.map(([s, label]) => (
        <Compose key={s} section={s} label={label} open={add === s} staff back="admin" />
      ))}

      {held.length > 0 && (
        <>
          <h2 id="waiting">Waiting for approval</h2>
          <p>These Buy &amp; sell posts from campers stay hidden until you approve them.</p>
          <Waiting held={held} back="/admin?tab=posts" tab="posts" />
        </>
      )}

      <h2>All posts</h2>
      <div className="adm-filters">
        {filters.map(([key, label, n]) => (
          <Link key={label} href={'/admin?tab=posts' + (key ? '&show=' + key : '')} aria-current={(section || '') === key ? 'true' : undefined}>
            {label} <span>{n}</span>
          </Link>
        ))}
      </div>
      {list.length === 0 && <p className="empty">Nothing here yet.</p>}
      <ul className="adm-posts">
        {list.map((p) => (
          <PostRow key={p.id} post={p} back={back} tab="posts" />
        ))}
      </ul>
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
        <Fold key={s.id} title={s.title} hint={s.body ? count(s.body.split(/\s+/).filter(Boolean).length, 'word') : 'Empty'} open={opened === s.id}>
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
        const hint = !r.calendar ? 'No calendar link' : stays === null ? 'Calendar not loading' : count(stays.length, 'booking') + ' coming up';
        return (
          <Fold key={r.id} title={r.title} hint={hint} open={opened === r.id}>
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

function Tv({ board, admin }: { board: Board; admin: boolean }) {
  return (
    <>
      <h2>TV board</h2>
      <p>
        The big-screen version of the board: announcements, events, Buy &amp; sell and the weather. It refreshes itself, so it
        can stay open on a TV all day.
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

      {admin && (
        <>
          <h2>Wi-Fi code on the TV board</h2>
          <Act tab="tv" action="wifi-save">
            <p className="note">
              Type the camp Wi-Fi name and password exactly as they are, capitals included. The TV board then shows a code that
              phones scan to join. Anyone who can see the TV board, on the TV or at its web address, can scan it. Clear the
              name and save to take the code off.
            </p>
            <label>
              Wi-Fi name
              <input name="name" maxLength={32} defaultValue={board.settings.wifi?.name} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            </label>
            <label>
              <span>Wi-Fi password {optional}</span>
              <input name="password" maxLength={63} defaultValue={board.settings.wifi?.password} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            </label>
            <button type="submit">Save Wi-Fi</button>
          </Act>
        </>
      )}
    </>
  );
}

function Accounts({ board, meId }: { board: Board; meId: string }) {
  // The owner sign-in first, then every account. Approval emails go to admins only.
  const people = [
    { id: OWNER.id, username: OWNER.username, role: 'admin' as const, email: board.settings.ownerEmail, note: 'signs in with the owner passcode' },
    ...board.accounts.map((a) => ({ ...a, note: 'added ' + when(a.createdAt) })),
  ];
  return (
    <>
      <h2>Sign-in accounts</h2>
      <p>
        Admins can do everything here. Moderators can add and delete posts and look after rentals. When a camper posts in Buy
        &amp; sell, an email goes to every admin with an address below.
      </p>
      {!mailReady() && (
        <p className="flash flash-error">Email is not connected yet, so no messages go out. Posts still wait on the Summary tab.</p>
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
              <Act tab="accounts" action="account-delete" id={a.id} className="remove">
                <button type="submit" className="quiet">
                  Delete account
                </button>
              </Act>
            )}
          </div>
          {a.role === 'admin' && (
            <Act tab="accounts" action="email-save" id={a.id} className="adm-inline">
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
        <Act tab="accounts" action="account-add" className="adm-form">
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

      <h2>Test the emails</h2>
      <Act tab="accounts" action="email-test">
        <p className="note">Sends a short test message to every address above, so you can check that email is working.</p>
        <button type="submit">Send a test email</button>
      </Act>
    </>
  );
}

function Settings({ board, admin, owner }: { board: Board; admin: boolean; owner: boolean }) {
  return (
    <>
      {admin && (
        <>
          <h2>Who can post announcements</h2>
          <Act tab="settings" action="settings">
            <label className="check">
              <input type="checkbox" name="openAnnouncements" defaultChecked={board.settings.openAnnouncements} />
              Let anyone post announcements. When this is off, only admins and moderators can.
            </label>
            <button type="submit">Save setting</button>
          </Act>
        </>
      )}

      {!owner && (
        <>
          <h2>Change your password</h2>
          <Act tab="settings" action="password">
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
        </>
      )}

      <h2>Sign out</h2>
      <Act tab="settings" action="logout" className="">
        <button type="submit">Sign out of the admin page</button>
      </Act>
    </>
  );
}
