import QRCode from 'qrcode';
import { CATEGORIES, clock, dayParts, visible, when, type Board } from '@/lib/board';
import type { Weather } from '@/lib/weather';

export type TvData = {
  version: string;
  announcements: { id: string; title: string; body: string; meta: string }[];
  events: { id: string; month: string; day: string; title: string; where: string }[];
  items: { id: string; kind: string; label: string; title: string; price: string; body: string; contact: string }[];
  weather: Weather | null;
  // The camp Wi-Fi name and a scan-to-join code (an SVG picture), when an admin has entered them.
  wifi: { name: string; qr: string } | null;
};

// The text a phone's camera understands as "join this Wi-Fi". Special characters get a backslash.
const esc = (text: string) => text.replace(/([\\;,:"])/g, '\\$1');
export const wifiText = (name: string, password: string) =>
  'WIFI:T:' + (password ? 'WPA' : 'nopass') + ';S:' + esc(name) + ';' + (password ? 'P:' + esc(password) + ';' : '') + ';';

async function wifiCode(board: Board): Promise<TvData['wifi']> {
  const wifi = board.settings.wifi;
  if (!wifi?.name) return null;
  const qr = await QRCode.toString(wifiText(wifi.name, wifi.password), { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
  return { name: wifi.name, qr };
}

// Everything the TV screen shows, already formatted for display. Only public post
// details go in here: no network hashes and no staff accounts.
export async function tvData(board: Board, weather: Weather | null): Promise<TvData> {
  return {
    weather,
    wifi: await wifiCode(board),
    // Changes with every deployment, so a TV left running reloads itself after an update.
    version: process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_URL || 'local',
    announcements: visible(board, 'announcements')
      .slice(0, 8)
      .map((p) => ({
        id: p.id,
        title: p.title,
        body: p.body,
        meta: (p.byAdmin ? 'Penn Oaks Campground' : p.name) + (p.lot ? ', Lot ' + p.lot : '') + ', ' + when(p.createdAt),
      })),
    events: visible(board, 'events')
      .slice(0, 12)
      .map((p) => {
        const d = dayParts(p.date!);
        return { id: p.id, month: d.mon, day: d.day, title: p.title, where: [d.weekday, clock(p.time), p.place].filter(Boolean).join(', ') };
      }),
    items: visible(board, 'classifieds')
      .slice(0, 12)
      .map((p) => ({
        id: p.id,
        kind: p.category!,
        label: CATEGORIES[p.category!],
        title: p.title,
        price: p.price || '',
        body: p.body,
        contact: p.contact || p.name,
      })),
  };
}

// For trying out the TV screen: the address /tv?test=20 shows that many made-up announcements
// in place of the real ones. Nothing is saved and the rest of the site is not affected.
const SAMPLES = [
  'Short one.',
  'A middle-sized announcement, about the length of a reminder from the office. It runs to a second line.',
  'A long announcement, to see how a full one looks on the screen. It keeps going for several lines, the way a notice about a water shut-off or a change to quiet hours might, with the details people need.',
];

export const testCount = (value: string | string[] | null | undefined) => {
  const n = Math.floor(Number(Array.isArray(value) ? value[0] : value));
  return n >= 1 ? Math.min(n, 40) : 0;
};

export function withTestPosts(data: TvData, count: number): TvData {
  if (!count) return data;
  const announcements = Array.from({ length: count }, (_, i) => ({
    id: 'test-' + (i + 1),
    title: 'Test announcement ' + (i + 1) + ' of ' + count,
    body: SAMPLES[i % SAMPLES.length],
    meta: 'Test post, not saved',
  }));
  return { ...data, announcements };
}
