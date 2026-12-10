import Link from 'next/link';
import { getBoard, waiting, when, type Rental } from '@/lib/board';
import { currentStaff, OWNER } from '@/lib/auth';
import { SITE } from '@/lib/contact';
import { getBookings } from '@/lib/bookings';
import { mailReady } from '@/lib/mail';
import { StaffBookings } from '@/components/bookings';
import { Flash, PostItem, Remove, Shell, type Query } from '@/components/ui';

export const metadata = { title: 'Manage the board', robots: { index: false } };

const ROLES = { admin: 'Admin', moderator: 'Moderator' } as const;

const optional = <span className="opt">optional</span>;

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
  const posts = [...board.posts].sort((a, b) => b.createdAt - a.createdAt);
  const held = waiting(board);
  const bookings = await Promise.all(board.rentals.map((r) => getBookings(r.calendar)));
  // The people approval emails can go to: the owner sign-in and every admin account.
  const admins = [
    { id: OWNER.id, username: OWNER.username, email: board.settings.ownerEmail },
    ...board.accounts.filter((a) => a.role === 'admin'),
  ];
  return (
    <Shell current="/admin">
      <h1>Manage the board</h1>
      <Flash q={q} />
      {q.error === 'calendar' && (
        <p className="flash flash-error" role="status">
          That is not a Vrbo calendar link. In Vrbo, use Export calendar, copy the link it gives you, and paste it in.
        </p>
      )}
      <p>
        Signed in as <b>{me.username}</b> ({ROLES[me.role]}). Every post on the site now shows a Remove link for you, and you
        can post announcements from the <Link href="/announcements">Announcements</Link> page.
      </p>

      <h2 id="waiting">Waiting for approval</h2>
      <p>Buy &amp; sell posts from campers stay hidden until you approve them here.</p>
      {held.length === 0 && <p className="empty">Nothing is waiting.</p>}
      {held.map((p) => (
        <div key={p.id} className="held">
          <PostItem post={p} back="/admin" />
          <div className="actions">
            <form method="post" action="/api/admin">
              <input type="hidden" name="action" value="post-approve" />
              <input type="hidden" name="id" value={p.id} />
              <button type="submit">Approve</button>
            </form>
            <Remove id={p.id} back="/admin" label="Reject and delete" />
          </div>
        </div>
      ))}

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
        <form method="post" action="/api/admin" className="panel">
          <input type="hidden" name="action" value="wifi-save" />
          <p className="note">
            <b>Wi-Fi code on the TV board.</b> Type the camp Wi-Fi name and password exactly as they are, capitals included. The
            TV board then shows a code that phones scan to join. Anyone who can see the TV board, on the TV or at its web
            address, can scan it. Clear the name and save to take the code off.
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
        </form>
      )}

      {admin && (
        <>
          <h2>Accounts</h2>
          <p>Admins can do everything on this page. Moderators can remove posts and post announcements.</p>
          <ul className="rows">
            <li>
              <span>
                <b>{OWNER.username}</b>
                <br />
                Admin, signs in with the owner passcode
              </span>
            </li>
            {board.accounts.map((a) => (
              <li key={a.id}>
                <span>
                  <b>{a.username}</b>
                  <br />
                  {ROLES[a.role]}, added {when(a.createdAt)}
                </span>
                {a.id !== me.id && (
                  <form method="post" action="/api/admin" className="remove">
                    <input type="hidden" name="action" value="account-delete" />
                    <input type="hidden" name="id" value={a.id} />
                    <button type="submit" className="quiet">
                      Delete account
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          <form method="post" action="/api/admin" className="panel">
            <input type="hidden" name="action" value="account-add" />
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
          </form>

          <h2>Approval emails</h2>
          <p>
            When a camper posts in Buy &amp; sell, an email goes to every admin with an address here. Clear an address and save
            to stop the emails for that person.
          </p>
          {!mailReady() && (
            <p className="flash flash-error">
              Email is not connected yet, so no messages go out. Posts still wait under Waiting for approval.
            </p>
          )}
          {admins.map((a) => (
            <form key={a.id} method="post" action="/api/admin" className="panel">
              <input type="hidden" name="action" value="email-save" />
              <input type="hidden" name="id" value={a.id} />
              <label>
                Email for {a.username}
                <input
                  type="email"
                  name="email"
                  maxLength={120}
                  defaultValue={a.email}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  placeholder="name@example.com"
                />
              </label>
              <button type="submit">Save email</button>
            </form>
          ))}
          <form method="post" action="/api/admin" className="panel">
            <input type="hidden" name="action" value="email-test" />
            <p className="note">Sends a short test message to every address above, so you can check that email is working.</p>
            <button type="submit">Send a test email</button>
          </form>

          <h2>Who can post announcements</h2>
          <form method="post" action="/api/admin" className="panel">
            <input type="hidden" name="action" value="settings" />
            <label className="check">
              <input type="checkbox" name="openAnnouncements" defaultChecked={board.settings.openAnnouncements} />
              Let anyone post announcements. When this is off, only admins and moderators can.
            </label>
            <button type="submit">Save setting</button>
          </form>

          <h2>Camp info sections</h2>
          {board.info.map((s) => (
            <form key={s.id} method="post" action="/api/admin" className="panel">
              <input type="hidden" name="id" value={s.id} />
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
                <button type="submit" name="action" value="info-delete" className="quiet">
                  Delete section
                </button>
              </div>
            </form>
          ))}
          <form method="post" action="/api/admin" className="panel">
            <input type="hidden" name="action" value="info-save" />
            <label>
              New section title
              <input name="title" required maxLength={60} placeholder="Quiet hours, Wi-Fi, Season dates" />
            </label>
            <label>
              Text
              <textarea name="body" rows={4} maxLength={4000} />
            </label>
            <button type="submit">Add section</button>
          </form>
        </>
      )}

      <h2>Vrbo rentals</h2>
      <p>
        These show on the <Link href="/rentals">Vrbo rentals</Link> page. Open the listing on Vrbo, copy its web address, and
        paste it here.
      </p>
      {board.rentals.map((r) => (
        <form key={r.id} method="post" action="/api/admin" className="panel">
          <input type="hidden" name="id" value={r.id} />
          <RentalFields rental={r} />
          <div className="actions">
            <button type="submit" name="action" value="rental-save">
              Save rental
            </button>
            <button type="submit" name="action" value="rental-delete" className="quiet" formNoValidate>
              Delete rental
            </button>
          </div>
        </form>
      ))}
      <form method="post" action="/api/admin" className="panel">
        <input type="hidden" name="action" value="rental-save" />
        <RentalFields />
        <button type="submit">Add rental</button>
      </form>

      <h2>Vrbo bookings</h2>
      <p>Read from each rental&apos;s Vrbo calendar link and checked every 30 minutes. Visitors see the dates only.</p>
      {board.rentals.length === 0 && <p className="empty">No rentals listed yet.</p>}
      <div className="stays">
        {board.rentals.map((r, i) => (
          <div key={r.id}>
            <h3>{r.title}</h3>
            <StaffBookings list={bookings[i]} linked={Boolean(r.calendar)} />
          </div>
        ))}
      </div>

      <h2>All posts</h2>
      {posts.length === 0 && <p className="empty">No posts yet.</p>}
      <ul className="rows">
        {posts.map((p) => (
          <li key={p.id}>
            <span>
              <b>{p.title}</b>
              <br />
              {p.section}, {p.byAdmin ? 'staff' : p.name}
              {!p.byAdmin && p.lot && ', Lot ' + p.lot}, {when(p.createdAt)}
              {p.pending && ', waiting for approval'}
            </span>
            <Remove id={p.id} back="/admin" />
          </li>
        ))}
      </ul>

      {me.id !== OWNER.id && (
        <>
          <h2>Change your password</h2>
          <form method="post" action="/api/admin" className="panel">
            <input type="hidden" name="action" value="password" />
            <label>
              Current password
              <input type="password" name="current" required maxLength={100} autoComplete="current-password" />
            </label>
            <label>
              New password, 8 characters or more
              <input type="password" name="next" required minLength={8} maxLength={100} autoComplete="new-password" />
            </label>
            <button type="submit">Change password</button>
          </form>
        </>
      )}

      <form method="post" action="/api/admin" className="signout">
        <input type="hidden" name="action" value="logout" />
        <button type="submit" className="quiet">
          Sign out
        </button>
      </form>
    </Shell>
  );
}
