import { getBoard } from '@/lib/board';
import { tvData } from '@/lib/tv';
import { getWeather } from '@/lib/weather';

export const dynamic = 'force-dynamic';

// The TV page asks this for the latest posts and weather every 30 seconds.
export async function GET() {
  const [board, weather] = await Promise.all([getBoard(), getWeather()]);
  return Response.json(tvData(board, weather), { headers: { 'Cache-Control': 'no-store' } });
}
