import { unstable_cache } from 'next/cache';
import { todayISO } from '@/lib/board';

// Bookings come from the private calendar link Vrbo gives the host of a listing
// ("Export calendar" in the Vrbo owner dashboard). The site only reads that link.
export type Booking = { start: string; end: string; label: string };

// CALENDAR_TEST_HOST lets a local test point at a stand-in calendar. It is not set on the live site.
const TEST_HOST = process.env.CALENDAR_TEST_HOST || '';

// Takes the calendar link the way a host would paste it and returns a safe address,
// or nothing if it does not point at Vrbo.
export function calendarLink(text: string) {
  try {
    const typed = text.trim().replace(/^webcal:/i, 'https:');
    const url = new URL(/^https?:/i.test(typed) ? typed : 'https://' + typed);
    if (TEST_HOST && url.host === TEST_HOST) return url.toString();
    if (!/(^|[.])(vrbo|homeaway)[.](com|io)$/.test(url.hostname.toLowerCase())) return '';
    url.protocol = 'https:';
    return url.toString();
  } catch {
    return '';
  }
}

const NL = String.fromCharCode(10);
const CR = String.fromCharCode(13);
const DAY = 864e5;
const stamp = (iso: string) => Date.parse(iso + 'T12:00:00Z');
const shift = (iso: string, days: number) => new Date(stamp(iso) + days * DAY).toISOString().slice(0, 10);

// Reads the date from a calendar value such as 20270703 or 20270703T160000Z.
function day(value: string) {
  const m = /^([0-9]{4})([0-9]{2})([0-9]{2})/.exec(value.trim());
  return m ? m[1] + '-' + m[2] + '-' + m[3] : '';
}

// Pulls the booked stretches out of an iCalendar file. "end" is the checkout day.
export function parseCalendar(text: string): Booking[] {
  const lines: string[] = [];
  for (const raw of text.split(CR).join('').split(NL)) {
    // A line that starts with a space or tab carries on the line before it.
    if ((raw.startsWith(' ') || raw.startsWith(String.fromCharCode(9))) && lines.length) lines[lines.length - 1] += raw.slice(1);
    else lines.push(raw);
  }
  const found: Booking[] = [];
  let open: Partial<Booking> | null = null;
  for (const line of lines) {
    const at = line.indexOf(':');
    const name = line.slice(0, at).split(';')[0].toUpperCase();
    const value = line.slice(at + 1);
    if (line.toUpperCase() === 'BEGIN:VEVENT') open = {};
    else if (line.toUpperCase() === 'END:VEVENT') {
      if (open?.start) {
        const end = open.end && open.end > open.start ? open.end : shift(open.start, 1);
        found.push({ start: open.start, end, label: open.label || 'Reserved' });
      }
      open = null;
    } else if (open && name === 'DTSTART') open.start = day(value);
    else if (open && name === 'DTEND') open.end = day(value);
    else if (open && name === 'SUMMARY') open.label = value.split('\\,').join(',').split('\\;').join(';').trim().slice(0, 80);
  }
  return found.sort((a, b) => a.start.localeCompare(b.start));
}

// Each calendar is fetched at most once every 30 minutes.
const load = unstable_cache(
  async (url: string) => {
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error('Calendar answered ' + res.status);
    const text = await res.text();
    if (!text.includes('BEGIN:VCALENDAR')) throw new Error('That address did not return a calendar');
    return parseCalendar(text);
  },
  ['penn-oaks-bookings-1'],
  { revalidate: 1800 },
);

// A calendar that failed is left alone for five minutes, so a Vrbo outage cannot slow every page.
const failedAt = new Map<string, number>();

// Bookings that have not ended yet, for the coming 18 months. Null means the calendar could not be read.
export async function getBookings(url?: string): Promise<Booking[] | null> {
  if (!url) return null;
  if (Date.now() - (failedAt.get(url) || 0) < 300_000) return null;
  try {
    const today = todayISO();
    const limit = shift(today, 548);
    return (await load(url)).filter((b) => b.end > today && b.start <= limit);
  } catch (err) {
    console.error('Bookings could not be read: ' + String(err));
    if (failedAt.size > 200) failedAt.clear();
    failedAt.set(url, Date.now());
    return null;
  }
}

// Joins bookings that touch or overlap, so the public list shows busy stretches, not single stays.
export function merged(list: Booking[]) {
  const out: Booking[] = [];
  for (const b of list) {
    const last = out[out.length - 1];
    if (last && b.start <= last.end) last.end = b.end > last.end ? b.end : last.end;
    else out.push({ ...b });
  }
  return out;
}

export const nights = (b: Booking) => Math.round((stamp(b.end) - stamp(b.start)) / DAY);

// "Jul 3 to Jul 10", with the year added when it is not this year.
export function span(b: Booking) {
  const year = todayISO().slice(0, 4);
  const show = (iso: string) =>
    new Date(stamp(iso)).toLocaleDateString('en-US', {
      timeZone: 'UTC',
      month: 'short',
      day: 'numeric',
      ...(iso.slice(0, 4) === year ? {} : { year: 'numeric' }),
    });
  return show(b.start) + ' to ' + show(b.end);
}
