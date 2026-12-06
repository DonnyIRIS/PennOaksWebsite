import type { Board } from '@/lib/board';

const NL = String.fromCharCode(10);

// The site's own address. The old one, pennoaks.org, is switched off (see next.config.mjs).
export const SITE = 'https://pennoakscamp.org';

// The campground's mailing address and phone, as the footer of every page shows them.
export const ADDRESS = 'Penn Oaks Campground, P.O. Box 88, Leeper, PA 16233';
export const PHONE = '814-744-3621';

// The Contact section a brand-new board starts with.
export const CONTACT = ['Penn Oaks Campground', 'P.O. Box 88', 'Leeper, PA 16233', 'Phone: ' + PHONE].join(NL);

// One-time fixes to the saved Contact section, asked for in December 2026, in order:
// 1 adds "P.O. Box 88" under the campground's name, 2 adds "Leeper, PA 16233" under that,
// 3 takes out the "Seasonal campsites" line. How far a board has got is saved with the next
// change to it, so after that the section is whatever staff type on the admin page.
const STEPS = 3;

export function fixContact(b: Board) {
  const s = b.settings;
  const done = s.contactFix ?? (s.townAdded ? 2 : s.poBoxAdded ? 1 : 0);
  if (done >= STEPS) return b;
  const contact = b.info.find((x) => x.id === 'contact');
  if (contact) {
    let lines = contact.body.split(NL);
    const has = (text: string) => lines.some((l) => l.includes(text));
    if (done < 1 && !has('Box 88')) {
      lines.splice(lines.findIndex((l) => l.trim() === 'Penn Oaks Campground') + 1 || lines.length, 0, 'P.O. Box 88');
    }
    const box = lines.findIndex((l) => l.includes('Box 88'));
    if (done < 2 && box >= 0 && !has('16233')) lines.splice(box + 1, 0, 'Leeper, PA 16233');
    lines = lines.filter((l) => l.trim().toLowerCase() !== 'seasonal campsites');
    contact.body = lines.join(NL);
  }
  b.settings = { ...s, contactFix: STEPS };
  return b;
}
