import Link from 'next/link';
import type { ReactNode } from 'react';
import { CATEGORIES, clock, dayParts, todayISO, when, type Post, type Section } from '@/lib/board';
import { formToken } from '@/lib/auth';
import { ADDRESS, PHONE } from '@/lib/contact';

export type Query = Record<string, string | string[] | undefined>;

const NAV = [
  ['/announcements', 'Announcements'],
  ['/events', 'Events'],
  ['/info', 'Camp info'],
  ['/classifieds', 'Buy & sell'],
  ['/rentals', 'Vrbo rentals'],
  ['/admin', 'Admin login'],
] as const;

export function Sign() {
  return <img src="/sign.avif" alt="Penn Oaks Seasonal Campsites" width={520} height={423} />;
}

export function Shell({ current, home, children }: { current?: string; home?: boolean; children: ReactNode }) {
  return (
    <>
      <header className={home ? 'top top-home' : 'top'}>
        {!home && (
          <Link href="/" className="logo">
            <Sign />
          </Link>
        )}
        <nav aria-label="Sections">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} aria-current={current === href ? 'page' : undefined}>
              {label}
            </Link>
          ))}
        </nav>
      </header>
      <main>{children}</main>
      <footer>
        <p>
          {ADDRESS}. Call <a href={'tel:' + PHONE}>{PHONE}</a>.
        </p>
        <p>
          <Link href="/admin">Manage the board</Link>
        </p>
      </footer>
    </>
  );
}

const MESSAGES: Record<string, string> = {
  posted: 'Posted. It is on the board now.',
  removed: 'Removed from the board.',
  saved: 'Saved.',
  restored: 'Put back on the board.',
  gone: 'That post is no longer on the board.',
  eventdate: 'That date does not look right. Pick the date again and save.',
  pending: 'Sent to the campground for approval. It will show on the board once it is approved.',
  approved: 'Approved. It is on the board now.',
  tested: 'Test email sent. Check the inbox of each admin address.',
  retry: 'That did not go through. Wait a few seconds, then post it again.',
  missing: 'Some required fields were empty. Fill them in and post it again.',
  date: 'Pick a date that is today or later.',
  phone: 'Enter a phone number with the area code, like 814-555-0100.',
  rate: 'You have posted several times in a short while. Try again in an hour.',
  busy: 'The board has taken a lot of posts today. Try again tomorrow.',
  closed: 'Only the campground can post announcements.',
  denied: 'You can only remove posts you made from this phone or computer.',
  login: 'That username or password is not right.',
  locked: 'Too many sign-in attempts. Wait 15 minutes, then try again.',
  signin: 'Sign in first.',
  adminonly: 'Only an admin can do that.',
  current: 'The current password is not right.',
  password: 'Passwords need 8 characters or more.',
  username: 'Usernames need 3 to 24 letters, numbers, dots, or dashes, and cannot be "owner".',
  taken: 'That username is already in use.',
  full: 'The board already has 50 accounts. Delete one before adding another.',
  self: 'You cannot delete the account you are signed in with.',
  link: 'That is not a Vrbo web address. Copy the address of the listing from Vrbo and paste it in.',
  rentals: 'The board already lists 40 rentals. Delete one before adding another.',
  email: 'That email address does not look right. Check it and save again.',
  noemail: 'No admin has an email address yet. Add one under Settings, Accounts and approval emails.',
  mailoff: 'Email is not connected yet, so nothing was sent.',
  mail: 'The email service did not take the message. Try again in a few minutes.',
  wifi: 'A Wi-Fi name can be up to 32 characters, and a Wi-Fi password is 8 to 63 characters. Check both and save again.',
};

export function Flash({ q }: { q: Query }) {
  const done = ['posted', 'pending', 'approved', 'tested', 'removed', 'restored', 'saved'].find((k) => q[k]);
  const key = done || (typeof q.error === 'string' ? q.error : '');
  if (!MESSAGES[key]) return null;
  return (
    <p className={q.error ? 'flash flash-error' : 'flash'} role="status">
      {MESSAGES[key]}
    </p>
  );
}

// On the public pages: tells signed-in staff how many posts in this section are waiting, with a link to review them.
export function StaffWaiting({ n }: { n: number }) {
  if (!n) return null;
  return (
    <p className="flash">
      {n === 1 ? '1 post is' : n + ' posts are'} waiting for approval. <Link href="/admin#waiting">Review</Link>
    </p>
  );
}

export function Remove({ id, back, label }: { id: string; back: string; label?: string }) {
  return (
    <form method="post" action="/api/remove" className="remove">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      <button type="submit" className="quiet">
        {label || 'Remove this post'}
      </button>
    </form>
  );
}

export function PostItem({ post, back, canRemove }: { post: Post; back: string; canRemove?: boolean }) {
  return (
    <article className="post" id={'p-' + post.id}>
      {post.category && <span className={'tag tag-' + post.category}>{CATEGORIES[post.category]}</span>}
      {post.pending && <span className="tag tag-wait">Waiting for approval</span>}
      <h3>
        {post.title}
        {post.price && <span className="price">{post.price}</span>}
      </h3>
      {post.date && <p className="where">{[dayParts(post.date).short, clock(post.time), post.place].filter(Boolean).join(', ')}</p>}
      {post.body && <p className="body">{post.body}</p>}
      <p className="meta">
        {post.byAdmin ? 'Penn Oaks Campground' : post.name}
        {post.lot && ', Lot ' + post.lot}, {when(post.createdAt)}
        {post.contact && <span className="contact">Reach me: {post.contact}</span>}
      </p>
      {canRemove && <Remove id={post.id} back={back} />}
    </article>
  );
}

export function EventItem({ post, canRemove }: { post: Post; canRemove?: boolean }) {
  const d = dayParts(post.date!);
  const where = [clock(post.time), post.place].filter(Boolean).join(', ');
  return (
    <article className="event" id={'p-' + post.id}>
      <time className="date" dateTime={post.date}>
        <span>{d.weekday}</span>
        <b>{d.day}</b>
      </time>
      <div>
        {post.pending && <span className="tag tag-wait tag-first">Waiting for approval</span>}
        <h3>{post.title}</h3>
        {where && <p className="where">{where}</p>}
        {post.body && <p className="body">{post.body}</p>}
        <p className="meta">Added by {post.byAdmin ? 'Penn Oaks Campground' : post.name}</p>
        {canRemove && <Remove id={post.id} back="/events" />}
      </div>
    </article>
  );
}

const optional = <span className="opt">optional</span>;

// `back="admin"` is set by the admin page so a staff post lands back on its Posts tab.
export function Compose({ section, label, open, staff, back }: { section: Section; label: string; open?: boolean; staff?: boolean; back?: string }) {
  const event = section === 'events';
  const item = section === 'classifieds';
  return (
    <details className="compose" open={open}>
      <summary>{label}</summary>
      <form method="post" action="/api/post">
        <input type="hidden" name="section" value={section} />
        <input type="hidden" name="token" value={formToken()} />
        {back && <input type="hidden" name="back" value={back} />}
        <p className="trap" aria-hidden="true">
          <label>
            Website
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </p>
        {item && (
          <label>
            Kind of post
            <select name="category" required defaultValue="for-sale">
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
          <input name="title" required maxLength={80} />
        </label>
        {event && (
          <div className="pair">
            <label>
              Date
              <input type="date" name="date" required min={todayISO()} />
            </label>
            <label>
              <span>Time {optional}</span>
              <input type="time" name="time" />
            </label>
          </div>
        )}
        {event && (
          <label>
            <span>Where {optional}</span>
            <input name="place" maxLength={80} placeholder="Pavilion, pond, site number" />
          </label>
        )}
        <label>
          <span>Details {event && optional}</span>
          <textarea name="body" rows={4} maxLength={1500} required={!event} />
        </label>
        {item && (
          <label>
            <span>Price {optional}</span>
            <input name="price" maxLength={30} placeholder="$40" />
          </label>
        )}
        {item && (
          <div className="pair">
            <label>
              <span>Site number {staff && optional}</span>
              <input name="site" required={!staff} maxLength={10} placeholder="12" />
            </label>
            <label>
              <span>Phone {staff && optional}</span>
              <input
                type="tel"
                name="phone"
                required={!staff}
                minLength={staff ? undefined : 10}
                maxLength={20}
                autoComplete="tel"
                placeholder="814-555-0100"
              />
            </label>
          </div>
        )}
        {!event && !item && (
          <label>
            <span>Lot number {staff && optional}</span>
            <input name="lot" required={!staff} maxLength={10} placeholder="12" />
          </label>
        )}
        {/* A staff post always shows as "Penn Oaks Campground", so only campers are asked for a name. */}
        {!staff && (
          <label>
            Your name
            <input name="name" required maxLength={40} autoComplete="name" placeholder={event ? 'First name and site number' : 'First name'} />
          </label>
        )}
        <p className="note">
          {staff && 'This shows as posted by Penn Oaks Campground. '}
          {!staff && 'The campground checks each post before it goes up. '}
          {item && !staff && 'Your site number and phone show on it. '}
          {!event && !item && !staff && 'Your lot number shows on it. '}
          Anyone with this web address can read what you post.
        </p>
        <button type="submit">{label}</button>
      </form>
    </details>
  );
}
