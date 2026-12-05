import { brandIcon } from '@/lib/brand-icon';

// Larger copies of the home screen icon, listed in the web app manifest.
export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ size: '192' }, { size: '512' }];
}

export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  return brandIcon(Number((await params).size));
}
