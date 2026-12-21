import { unstable_cache, revalidateTag } from 'next/cache';
import { get, put } from '@vercel/blob';
import { promises as fs } from 'fs';
import path from 'path';
import { CONTACT, fixContact } from '@/lib/contact';

export type Section = 'announcements' | 'events' | 'classifieds';
export const CATEGORIES = { 'for-sale': 'For sale', wanted: 'Wanted', free: 'Free', lost: 'Lost', found: 'Found' } as const;
export type Category = keyof typeof CATEGORIES;
export type Post = {
  id: string;
  section: Section;
  title: string;
  body: string;
  name: string;
  createdAt: number;
  ipHash: string;
  byAdmin?: boolean;
  category?: Category;
  price?: string;
  contact?: string;
  // The camper's lot number on an announcement. It shows next to their name.
  lot?: string;
  date?: string;
  time?: string;
  place?: string;
  // Anything a camper posts waits, hidden, until staff approve it. Staff posts go straight up.
  pending?: boolean;
};
export type InfoSection = { id: string; title: string; body: string };
// A place to stay that is listed on Vrbo. Staff add these; visitors tap through to Vrbo to book.
// "calendar" is the host's private Vrbo calendar link; the site reads booked dates from it and never shows the link.
export type Rental = { id: string; title: string; note: string; body: string; url: string; calendar?: string };
export type Role = 'admin' | 'moderator';
// Staff sign-in accounts. Only a salted hash of each password is stored.
export type Account = { id: string; username: string; role: Role; salt: string; hash: string; createdAt: number; email?: string };
export type Board = {
  posts: Post[];
  info: InfoSection[];
  rentals: Rental[];
  // ownerEmail is the address for the built-in "owner" sign-in, which has no account of its own.
  // contactFix (and the two older flags) record the one-time Contact fixes in lib/contact.ts.
  settings: {
    openAnnouncements: boolean;
    ownerEmail?: string;
    poBoxAdded?: boolean;
    townAdded?: boolean;
    contactFix?: number;
    // The camp Wi-Fi, shown on the TV board as a code phones can scan to join. A blank password means an open network.
    wifi?: { name: string; password: string };
  };
  accounts: Account[];
  // Posts that staff deleted in the last week, newest first, so a slip can be undone. Never shown to the public.
  trash?: { post: Post; at: number }[];
};

// The whole board lives in one JSON document: Vercel Blob in production, a local file in development.
const KEY = 'board.json';
const FILE = path.join(process.cwd(), '.data', KEY);
const onBlob = Boolean(process.env.VERCEL || process.env.BLOB_READ_WRITE_TOKEN);
const DAY = 864e5;
const TZ = 'America/New_York';

const seed = (): Board => ({
  posts: [],
  info: [{ id: 'contact', title: 'Contact', body: CONTACT }],
  rentals: [],
  settings: { openAnnouncements: false },
  accounts: [],
});

async function read(): Promise<{ board: Board; etag?: string }> {
  let text: string | undefined;
  let etag: string | undefined;
  if (onBlob) {
    // Ask for the file uncompressed. Once it passed about 1 KB the store began compressing it on the
    // way out and marking its version tag "W/...", which the save check then refused every time.
    const res = await get(KEY, { access: 'private', useCache: false, headers: { 'accept-encoding': 'identity' } });
    if (res?.stream) {
      text = await new Response(res.stream).text();
      etag = res.blob.etag.replace(/^W\//, '');
    }
  } else {
    text = await fs.readFile(FILE, 'utf8').catch(() => undefined);
  }
  if (!text) return { board: seed() };
  return { board: fixContact({ ...seed(), ...(JSON.parse(text) as Partial<Board>) }), etag };
}

export const getBoard = unstable_cache(async () => (await read()).board, ['penn-oaks-board-5'], {
  tags: ['board'],
  revalidate: 900,
});

export class BoardError extends Error {}

function prune(b: Board) {
  const now = Date.now();
  const monthAgo = new Date(now - 30 * DAY).toISOString().slice(0, 10);
  b.posts = b.posts
    .filter((p) =>
      p.section === 'events' ? (p.date || '') >= monthAgo : p.section === 'classifieds' ? now - p.createdAt < 60 * DAY : true,
    )
    .slice(-800);
  if (b.trash) b.trash = b.trash.filter((t) => now - t.at < 7 * DAY).slice(0, 10);
}

// Read the latest copy, change it, and write it back. The write only succeeds if nobody
// else saved in between; otherwise it starts over with the newer copy.
export async function mutate<T>(change: (b: Board) => T): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const { board, etag } = await read();
    const result = change(board);
    prune(board);
    const json = JSON.stringify(board);
    try {
      if (onBlob) {
        await put(KEY, json, {
          access: 'private',
          contentType: 'application/json',
          addRandomSuffix: false,
          ...(etag ? { ifMatch: etag } : { allowOverwrite: false }),
        });
      } else {
        await fs.mkdir(path.dirname(FILE), { recursive: true });
        await fs.writeFile(FILE, json);
      }
      revalidateTag('board', { expire: 0 });
      return result;
    } catch (err) {
      if (!onBlob || attempt >= 3) throw err;
    }
  }
}

export function addPost(post: Post, limits: boolean) {
  return mutate((b) => {
    if (limits) {
      const now = Date.now();
      const open = b.posts.filter((p) => !p.byAdmin);
      const mine = open.filter((p) => p.ipHash === post.ipHash);
      if (post.section === 'announcements' && !b.settings.openAnnouncements) throw new BoardError('closed');
      if (mine.filter((p) => now - p.createdAt < DAY / 24).length >= 10) throw new BoardError('rate');
      if (mine.filter((p) => now - p.createdAt < DAY).length >= 30) throw new BoardError('rate');
      if (open.filter((p) => now - p.createdAt < DAY).length >= 120) throw new BoardError('busy');
    }
    b.posts.push(post);
    return adminEmails(b);
  });
}

// An email address the way someone would type it, tidied up, or nothing if it does not look like one.
export function validEmail(text: string) {
  const email = text.trim().toLowerCase();
  return email.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
}

// Who hears about a post that needs approval: the owner and every admin account with an address.
export function adminEmails(b: Board) {
  const list = [b.settings.ownerEmail, ...b.accounts.filter((a) => a.role === 'admin').map((a) => a.email)];
  return [...new Set(list.filter((e): e is string => Boolean(e)))];
}

// Posts waiting for approval, oldest first.
export const waiting = (b: Board) => b.posts.filter((p) => p.pending).sort((x, y) => x.createdAt - y.createdAt);

// Takes a Vrbo web address the way staff would paste it and returns a safe https link,
// or nothing if it does not point at Vrbo.
export function vrboLink(text: string) {
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text);
    if (!/(^|\.)vrbo\.(com|io)$/.test(url.hostname.toLowerCase())) return '';
    url.protocol = 'https:';
    return url.toString();
  } catch {
    return '';
  }
}

export const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());

export function visible(board: Board, section: Section): Post[] {
  const posts = board.posts.filter((p) => p.section === section && !p.pending);
  if (section === 'events') {
    const today = todayISO();
    const key = (p: Post) => (p.date || '') + (p.time || '99');
    return posts.filter((p) => (p.date || '') >= today).sort((a, b) => key(a).localeCompare(key(b)));
  }
  const fresh = section === 'classifieds' ? posts.filter((p) => Date.now() - p.createdAt < 45 * DAY) : posts;
  return fresh.sort((a, b) => b.createdAt - a.createdAt);
}

export function dayParts(iso: string) {
  const d = new Date(iso + 'T12:00:00Z');
  const f = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
  return {
    weekday: f({ weekday: 'short' }),
    day: f({ day: 'numeric' }),
    mon: f({ month: 'short' }),
    month: f({ month: 'long', year: 'numeric' }),
    short: f({ weekday: 'short', month: 'short', day: 'numeric' }),
  };
}

export function clock(t?: string) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return ((h + 11) % 12) + 1 + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM');
}

export function when(ms: number) {
  const d = new Date(ms);
  if (new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d) === todayISO()) return 'today';
  return d.toLocaleDateString('en-US', { timeZone: TZ, month: 'short', day: 'numeric' });
}
