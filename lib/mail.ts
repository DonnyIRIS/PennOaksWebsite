import { CATEGORIES, type Post } from '@/lib/board';
import { SITE } from '@/lib/contact';

// Email goes out through Resend (resend.com). RESEND_API_KEY comes from the Resend
// integration on Vercel; MAIL_FROM must be an address on a domain verified there.
const API = process.env.RESEND_API_URL || 'https://api.resend.com/emails';
const FROM = process.env.MAIL_FROM || 'Penn Oaks Campground <board@pennoakscamp.org>';
const ADMIN_PAGE = SITE + '/admin';
const NL = String.fromCharCode(10);

export const mailReady = () => Boolean(process.env.RESEND_API_KEY);

export type MailResult = 'sent' | 'off' | 'none' | 'failed';

// Never throws and never waits more than four seconds, so a mail problem cannot hold up or lose a post.
export async function sendMail(to: string[], subject: string, text: string): Promise<MailResult> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return 'off';
  if (to.length === 0) return 'none';
  try {
    const res = await fetch(API, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: to.slice(0, 50), subject: subject.split(/\s+/).join(' ').trim().slice(0, 150), text }),
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) console.error('Mail was not accepted: ' + res.status + ' ' + (await res.text()).slice(0, 300));
    return res.ok ? 'sent' : 'failed';
  } catch (err) {
    console.error('Mail could not be sent: ' + String(err));
    return 'failed';
  }
}

// The message admins get when a camper's Buy & sell post is waiting.
export function pendingNotice(post: Post) {
  const lines = [
    'A new Buy & sell post is waiting for approval. It will not show on the board until someone approves it.',
    '',
    'Kind: ' + (post.category ? CATEGORIES[post.category] : ''),
    'What it is: ' + post.title,
    post.price && 'Price: ' + post.price,
    'From: ' + post.name,
    post.contact && 'How to reach them: ' + post.contact,
    '',
    post.body,
    '',
    'Approve or reject it here (sign in first):',
    ADMIN_PAGE,
  ];
  return { subject: 'Buy & sell post waiting: ' + post.title, text: lines.filter((l) => typeof l === 'string').join(NL) };
}
