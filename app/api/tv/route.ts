import { getBoard } from '@/lib/board';
import { testCount, tvData, withTestPosts } from '@/lib/tv';
import { getWeather } from '@/lib/weather';

export const dynamic = 'force-dynamic';

// The TV page asks this for the latest posts and weather every 30 seconds.
// With ?test=20 it swaps in that many made-up announcements, for trying out the screen.
export async function GET(req: Request) {
  const test = testCount(new URL(req.url).searchParams.get('test'));
  const [board, weather] = await Promise.all([getBoard(), getWeather()]);
  return Response.json(withTestPosts(await tvData(board, weather), test), { headers: { 'Cache-Control': 'no-store' } });
}
