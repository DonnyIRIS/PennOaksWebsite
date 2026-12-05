import { CATEGORIES, clock, dayParts, visible, when, type Board } from '@/lib/board';
import type { Weather } from '@/lib/weather';

export type TvData = {
  version: string;
  announcements: { id: string; title: string; body: string; meta: string }[];
  events: { id: string; month: string; day: string; title: string; where: string }[];
  items: { id: string; kind: string; label: string; title: string; price: string; body: string; contact: string }[];
  weather: Weather | null;
};

// Everything the TV screen shows, already formatted for display. Only public post
// details go in here: no network hashes and no staff accounts.
export function tvData(board: Board, weather: Weather | null): TvData {
  return {
    weather,
    // Changes with every deployment, so a TV left running reloads itself after an update.
    version: process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_URL || 'local',
    announcements: visible(board, 'announcements')
      .slice(0, 8)
      .map((p) => ({
        id: p.id,
        title: p.title,
        body: p.body,
        meta: (p.byAdmin ? 'Penn Oaks Campground' : p.name) + ', ' + when(p.createdAt),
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
