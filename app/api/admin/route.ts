import { randomBytes } from 'crypto';
import { cookies } from 'next/headers';
import { adminEmails, BoardError, CATEGORIES, getBoard, mutate, validEmail, vrboLink, type Category, type Role } from '@/lib/board';
import { checkLogin, clean, COOKIE, currentStaff, goTo, hashPassword, ipHash, OWNER, sameOrigin, sessionCookie } from '@/lib/auth';
import { calendarLink } from '@/lib/bookings';
import { sendMail } from '@/lib/mail';

const SESSION = { ...COOKIE, maxAge: 30 * 86400 };
// The tabs of the admin page. Every form says which tab it is on, so the answer lands back on that tab.
const TABS = ['posts', 'info', 'rentals', 'settings'];
const SHOW = ['announcements', 'events', 'classifieds'];
// Passwords are taken as typed (no trimming), up to 100 characters.
const password = (v: FormDataEntryValue | null) => String(v ?? '').slice(0, 100);

// Failed sign-ins per network over the last 15 minutes. Kept in memory: it slows
// password guessing without needing a database.
const failed = new Map<string, number[]>();
function recentFailures(ip: string) {
  if (failed.size > 5000) failed.clear();
  const list = (failed.get(ip) || []).filter((t) => Date.now() - t < 15 * 60e3);
  failed.set(ip, list);
  return list;
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response('Bad request', { status: 400 });
  const f = await req.formData();
  const action = clean(f.get('action'), 20);
  const tab = clean(f.get('tab'), 12);
  // "show" is the filter on the Posts list and "open" is the part of a tab that was unfolded; both are kept.
  const show = clean(f.get('show'), 20);
  const open = clean(f.get('open'), 12).replace(/[^a-z0-9]/g, '');
  const to = (query: string) =>
    goTo(
      '/admin?' +
        (TABS.includes(tab) ? 'tab=' + tab + '&' : '') +
        (SHOW.includes(show) ? 'show=' + show + '&' : '') +
        query +
        (open && !query.includes('open=') ? '&open=' + open : ''),
    );
  const fail = (code: string) => to('error=' + code);
  const jar = await cookies();

  if (action === 'login') {
    const tries = recentFailures(await ipHash());
    if (tries.length >= 8) return fail('locked');
    const match = await checkLogin(clean(f.get('username'), 24), password(f.get('password')));
    if (!match) {
      tries.push(Date.now());
      await new Promise((r) => setTimeout(r, 1200));
      return fail('login');
    }
    jar.set('po_admin', sessionCookie(match.staff.id, match.key), SESSION);
    return goTo('/admin');
  }

  const me = await currentStaff();
  if (!me) return fail('signin');

  if (action === 'logout') {
    jar.delete('po_admin');
    return goTo('/');
  }
  if (action === 'password') {
    const next = password(f.get('next'));
    if (me.id === OWNER.id || !(await checkLogin(me.username, password(f.get('current'))))) return fail('current');
    if (next.length < 8) return fail('password');
    const fresh = hashPassword(next);
    await mutate((b) => {
      b.accounts = b.accounts.map((a) => (a.id === me.id ? { ...a, ...fresh } : a));
    });
    jar.set('po_admin', sessionCookie(me.id, fresh.hash), SESSION);
    return to('saved=1');
  }

  // Admins and moderators both approve Buy & sell posts. Rejecting one is the ordinary remove.
  if (action === 'post-approve') {
    const id = clean(f.get('id'), 20);
    await mutate((b) => {
      const post = b.posts.find((p) => p.id === id);
      if (post) delete post.pending;
    });
    return to('approved=1');
  }

  // Admins and moderators both look after the Vrbo rentals list.
  if (action === 'rental-delete') {
    const id = clean(f.get('id'), 20);
    await mutate((b) => {
      b.rentals = b.rentals.filter((x) => x.id !== id);
    });
    return to('saved=1');
  }
  // Put back a post that staff deleted in the last week.
  if (action === 'post-restore') {
    const id = clean(f.get('id'), 20);
    await mutate((b) => {
      const kept = (b.trash || []).find((t) => t.post.id === id);
      if (!kept) return;
      b.trash = (b.trash || []).filter((t) => t !== kept);
      if (!b.posts.some((p) => p.id === id)) b.posts.push(kept.post);
    });
    return to('restored=1');
  }
  // Change a post in place, so a typo does not mean deleting it and typing it again.
  if (action === 'post-edit') {
    const id = clean(f.get('id'), 20);
    const title = clean(f.get('title'), 80);
    const body = clean(f.get('body'), 1500);
    const again = (code: string) => to('error=' + code + '&edit=' + id);
    if (!title) return again('missing');
    try {
      await mutate((b) => {
        const p = b.posts.find((x) => x.id === id);
        if (!p) throw new BoardError('gone');
        if (p.section === 'events') {
          const date = clean(f.get('date'), 10);
          const time = clean(f.get('time'), 5);
          if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new BoardError('eventdate');
          if (time && !/^[0-9]{2}:[0-9]{2}$/.test(time)) throw new BoardError('missing');
          Object.assign(p, { date, time: time || undefined, place: clean(f.get('place'), 80) || undefined });
        } else if (!body) {
          throw new BoardError('missing');
        }
        if (p.section === 'announcements') {
          p.lot = clean(f.get('lot'), 16).replace(/^(lot|site)/i, '').replace(/^[ #]+/, '').slice(0, 10) || undefined;
        }
        if (p.section === 'classifieds') {
          const category = clean(f.get('category'), 20) as Category;
          if (!(category in CATEGORIES)) throw new BoardError('missing');
          Object.assign(p, { category, price: clean(f.get('price'), 30) || undefined, contact: clean(f.get('contact'), 60) || undefined });
        }
        Object.assign(p, { title, body });
      });
    } catch (err) {
      if (err instanceof BoardError) return again(err.message);
      throw err;
    }
    return to('saved=1');
  }
  if (action === 'rental-save') {
    const typedCalendar = clean(f.get('calendar'), 600);
    const calendar = calendarLink(typedCalendar);
    if (typedCalendar && !calendar) return fail('calendar');
    const rental = {
      id: clean(f.get('id'), 20) || randomBytes(4).toString('hex'),
      title: clean(f.get('title'), 80),
      note: clean(f.get('note'), 80),
      body: clean(f.get('body'), 1500),
      url: vrboLink(clean(f.get('url'), 500)),
      calendar: calendar || undefined,
    };
    if (!rental.title) return fail('missing');
    if (!rental.url) return fail('link');
    try {
      await mutate((b) => {
        const at = b.rentals.findIndex((x) => x.id === rental.id);
        if (at >= 0) b.rentals[at] = rental;
        else if (b.rentals.length >= 40) throw new BoardError('rentals');
        else b.rentals.push(rental);
      });
    } catch (err) {
      if (err instanceof BoardError) return fail(err.message);
      throw err;
    }
    return to('saved=1&open=' + rental.id);
  }

  // Everything below is for admins only.
  if (me.role !== 'admin') return fail('adminonly');

  if (action === 'settings') {
    const open = f.get('openAnnouncements') === 'on';
    await mutate((b) => {
      b.settings.openAnnouncements = open;
    });
  }
  // The camp Wi-Fi for the scan-to-join code on the TV board. A blank name takes the code off the screen.
  if (action === 'wifi-save') {
    const name = clean(f.get('name'), 40);
    const password = String(f.get('password') ?? '').split(/[\r\n]/).join('').trim();
    if (name.length > 32 || (password && (password.length < 8 || password.length > 63))) return fail('wifi');
    await mutate((b) => {
      b.settings.wifi = name ? { name, password } : undefined;
    });
  }
  // Where approval emails go. A blank address stops them for that person.
  if (action === 'email-save') {
    const id = clean(f.get('id'), 20);
    const typed = clean(f.get('email'), 200);
    const email = validEmail(typed);
    if (typed && !email) return fail('email');
    await mutate((b) => {
      if (id === OWNER.id) b.settings.ownerEmail = email || undefined;
      else b.accounts = b.accounts.map((a) => (a.id === id ? { ...a, email: email || undefined } : a));
    });
  }
  if (action === 'email-test') {
    const text = 'This is a test from the Penn Oaks Campground board. Approval emails will come to this address.';
    const sent = await sendMail(adminEmails(await getBoard()), 'Test email from the Penn Oaks board', text);
    if (sent !== 'sent') return fail(sent === 'off' ? 'mailoff' : sent === 'none' ? 'noemail' : 'mail');
    return to('tested=1');
  }
  if (action === 'info-save') {
    const id = clean(f.get('id'), 20) || randomBytes(4).toString('hex');
    const title = clean(f.get('title'), 60);
    const body = clean(f.get('body'), 4000);
    if (!title) return fail('missing');
    await mutate((b) => {
      const existing = b.info.find((s) => s.id === id);
      if (existing) Object.assign(existing, { title, body });
      else b.info.push({ id, title, body });
    });
    return to('saved=1&open=' + id);
  }
  if (action === 'info-delete') {
    const id = clean(f.get('id'), 20);
    await mutate((b) => {
      b.info = b.info.filter((s) => s.id !== id);
    });
  }
  if (action === 'account-add') {
    const username = clean(f.get('username'), 24).toLowerCase();
    const asked = clean(f.get('role'), 12);
    const role: Role | undefined = asked === 'admin' || asked === 'moderator' ? asked : undefined;
    const secret = password(f.get('password'));
    const typed = clean(f.get('email'), 200);
    const email = validEmail(typed);
    if (typed && !email) return fail('email');
    if (!/^[a-z0-9][a-z0-9._-]{2,23}$/.test(username) || username === OWNER.username) return fail('username');
    if (secret.length < 8) return fail('password');
    if (!role) return fail('missing');
    const account = { id: randomBytes(4).toString('hex'), username, role, ...hashPassword(secret), createdAt: Date.now(), email: email || undefined };
    try {
      await mutate((b) => {
        if (b.accounts.some((a) => a.username === username)) throw new BoardError('taken');
        if (b.accounts.length >= 50) throw new BoardError('full');
        b.accounts.push(account);
      });
    } catch (err) {
      if (err instanceof BoardError) return fail(err.message);
      throw err;
    }
  }
  if (action === 'account-delete') {
    const id = clean(f.get('id'), 20);
    if (id === me.id) return fail('self');
    await mutate((b) => {
      b.accounts = b.accounts.filter((a) => a.id !== id);
    });
  }
  return to('saved=1');
}
