import { randomBytes } from 'crypto';
import { cookies } from 'next/headers';
import { addPost, BoardError, CATEGORIES, todayISO, type Category, type Post, type Section } from '@/lib/board';
import { clean, COOKIE, formTokenAge, goTo, ipHash, isStaff, mineEntry, sameOrigin } from '@/lib/auth';
import { pendingNotice, sendMail } from '@/lib/mail';

const SECTIONS: Section[] = ['announcements', 'events', 'classifieds'];

export async function POST(req: Request) {
  const f = await req.formData();
  const section = clean(f.get('section'), 20) as Section;
  if (!SECTIONS.includes(section) || !sameOrigin(req)) return new Response('Bad request', { status: 400 });
  const staff = await isStaff();
  const fromAdmin = staff && clean(f.get('back'), 10) === 'admin';
  const fail = (code: string) => goTo((fromAdmin ? '/admin?tab=posts&add=' + section + '&' : '/' + section + '?') + 'error=' + code);

  const age = formTokenAge(clean(f.get('token'), 80));
  // "website" is a hidden field people never see; only scripts fill it in.
  if (clean(f.get('website'), 200) || (!staff && (age < 2000 || age > 864e5))) return fail('retry');

  const post: Post = {
    id: randomBytes(6).toString('hex'),
    section,
    title: clean(f.get('title'), 80),
    body: clean(f.get('body'), 1500),
    name: clean(f.get('name'), 40) || (staff ? 'Penn Oaks Campground' : ''),
    createdAt: Date.now(),
    ipHash: await ipHash(),
    byAdmin: staff || undefined,
  };
  if (!post.title || !post.name) return fail('missing');

  if (section === 'events') {
    post.date = clean(f.get('date'), 10);
    post.time = clean(f.get('time'), 5) || undefined;
    post.place = clean(f.get('place'), 80) || undefined;
    const validDate = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(post.date) && !Number.isNaN(Date.parse(post.date));
    if (!validDate || post.date < todayISO()) return fail('date');
    if (post.time && !/^[0-9]{2}:[0-9]{2}$/.test(post.time)) return fail('missing');
  } else if (!post.body) {
    return fail('missing');
  }
  if (section === 'announcements') {
    // Campers must give their lot number; staff may. It shows next to the name on the post.
    const lot = clean(f.get('lot'), 16).replace(/^(lot|site)/i, '').replace(/^[ #]+/, '').slice(0, 10);
    if (!staff && !lot) return fail('missing');
    post.lot = lot || undefined;
  }
  if (section === 'classifieds') {
    const category = clean(f.get('category'), 20) as Category;
    if (!(category in CATEGORIES)) return fail('missing');
    post.category = category;
    post.price = clean(f.get('price'), 30) || undefined;
    // Campers must give a site number and a phone number; both show on the post.
    const site = clean(f.get('site'), 16).replace(/^site/i, '').replace(/^[ #]+/, '').slice(0, 10);
    const phone = clean(f.get('phone'), 20);
    if (!staff && !site) return fail('missing');
    const digits = phone.split(/[^0-9]/).join('').length;
    if ((phone || !staff) && (digits < 10 || /[^0-9 ()+.x-]/i.test(phone))) return fail('phone');
    post.contact = [site && 'Site ' + site, phone].filter(Boolean).join(', ') || undefined;
  }
  // Whatever a camper posts waits for the campground to approve it. Staff posts go straight up.
  if (!staff) post.pending = true;

  let admins: string[];
  try {
    admins = await addPost(post, !staff);
  } catch (err) {
    if (err instanceof BoardError) return fail(err.message);
    throw err;
  }

  const jar = await cookies();
  const mine = (jar.get('po_mine')?.value || '').split(',').filter(Boolean).slice(-29);
  jar.set('po_mine', [...mine, mineEntry(post.id)].join(','), { ...COOKIE, maxAge: 90 * 86400 });
  if (post.pending) {
    const notice = pendingNotice(post);
    await sendMail(admins, notice.subject, notice.text);
  }
  if (fromAdmin) return goTo('/admin?tab=posts&posted=1');
  return goTo('/' + section + (post.pending ? '?pending=1#p-' : '?posted=1#p-') + post.id);
}
