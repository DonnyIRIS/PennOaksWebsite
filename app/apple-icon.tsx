import { brandIcon } from '@/lib/brand-icon';

// The icon an iPhone uses when the board is added to the home screen.
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return brandIcon(180);
}
