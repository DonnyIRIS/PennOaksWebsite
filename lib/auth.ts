import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { cookies, headers } from 'next/headers';
import { getBoard, type Account, type Role } from '@/lib/board';

const secret = () => process.env.SESSION_SECRET || 'local-development-only';
const sign = (v: string) => createHmac('sha256', secret()).update(v).digest('base64url').slice(0, 32);

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const COOKIE = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/' };

// Staff are the people who run the board. Admins can do everything; moderators can
// remove posts and post announcements.
export type Staff = { id: string; username: string; role: Role };

// The owner sign-in (username "owner", passcode in the ADMIN_PASSCODE environment variable)
// always works, so the board can be recovered even if every account is deleted.
export const OWNER: Staff = { id: 'owner', username: 'owner', role: 'admin' };

const toStaff = (a: Account): Staff => ({ id: a.id, username: a.username, role: a.role });

// Passwords are stored as salted scrypt hashes, never as text.
export function hashPassword(password: string, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: scryptSync(password, salt, 32).toString('hex') };
}

// Returns the staff member plus the key their session is signed with, or null.
export async function checkLogin(username: string, password: string) {
  const name = username.trim().toLowerCase();
  if (name === OWNER.username) {
    const real = process.env.ADMIN_PASSCODE || '';
    return real.length >= 8 && same(sign('pass:' + password), sign('pass:' + real)) ? { staff: OWNER, key: real } : null;
  }
  const account = (await getBoard()).accounts.find((a) => a.username === name);
  // Hash even when the username is unknown, so the response time gives nothing away.
  const { hash } = hashPassword(password, account?.salt || 'unknown-account');
  return account && same(hash, account.hash) ? { staff: toStaff(account), key: account.hash } : null;
}

// A session is signed with the account's password hash, so changing the password
// or deleting the account signs that person out everywhere.
const sessionSignature = (id: string, exp: string, key: string) => sign(['session', id, exp, key].join(':'));

export function sessionCookie(id: string, key: string) {
  const exp = String(Date.now() + 30 * 864e5);
  return [id, exp, sessionSignature(id, exp, key)].join('.');
}

export async function currentStaff(): Promise<Staff | null> {
  const [id, exp, sig] = ((await cookies()).get('po_admin')?.value || '').split('.');
  if (!id || !(Number(exp) > Date.now())) return null;
  let staff = OWNER;
  let key = process.env.ADMIN_PASSCODE || '';
  if (id !== OWNER.id) {
    const account = (await getBoard()).accounts.find((a) => a.id === id);
    if (!account) return null;
    staff = toStaff(account);
    key = account.hash;
  }
  return same(sig || '', sessionSignature(id, exp, key)) ? staff : null;
}

export const isStaff = async () => Boolean(await currentStaff());

// Each form carries a signed timestamp, so a post sent instantly by a script can be turned away.
export function formToken() {
  const t = String(Date.now());
  return t + '.' + sign('form:' + t);
}

export function formTokenAge(token: string) {
  const [t, sig] = token.split('.');
  return same(sig || '', sign('form:' + t)) ? Date.now() - Number(t) : -1;
}

// People can remove their own posts from the browser they posted with.
export const mineEntry = (id: string) => id + '.' + sign('mine:' + id);

export async function myPosts() {
  const raw = (await cookies()).get('po_mine')?.value || '';
  const ids = raw
    .split(',')
    .map((e) => e.split('.'))
    .filter(([id, sig]) => id && same(sig || '', sign('mine:' + id)))
    .map(([id]) => id);
  return new Set(ids);
}

export async function ipHash() {
  const ip = ((await headers()).get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  return createHash('sha256').update(secret() + ip).digest('hex').slice(0, 16);
}

export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === (req.headers.get('x-forwarded-host') || req.headers.get('host'));
  } catch {
    return false;
  }
}

export const clean = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? '')
    .split(String.fromCharCode(13))
    .join('')
    .trim()
    .slice(0, max);

export const goTo = (location: string) => new Response(null, { status: 303, headers: { Location: location } });
