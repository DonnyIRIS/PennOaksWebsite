import { headers } from 'next/headers';
import QRCode from 'qrcode';
import { getBoard } from '@/lib/board';
import { testCount, tvData, withTestPosts } from '@/lib/tv';
import { getWeather } from '@/lib/weather';
import { TvBoard } from './board';
import './tv.css';
import './tv-weather.css';

export const metadata = { title: 'TV display' };
export const dynamic = 'force-dynamic';

// If the page's own script never starts (an old TV browser), fall back to a plain reload every 5 minutes.
const FALLBACK = 'setInterval(function(){if(!window.tvLive&&navigator.onLine!==false)location.reload()},300000)';

export default async function Page({ searchParams }: { searchParams: Promise<{ test?: string | string[] }> }) {
  // /tv?test=20 shows 20 made-up announcements instead of the real ones, to try out the screen.
  const test = testCount((await searchParams).test);
  const host = (await headers()).get('host') || 'pennoakscamp.org';
  const qr = await QRCode.toString('https://' + host + '/', { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
  const [board, weather] = await Promise.all([getBoard(), getWeather()]);
  return (
    <>
      <TvBoard initial={withTestPosts(await tvData(board, weather), test)} address={host} qr={qr} test={test} />
      <script dangerouslySetInnerHTML={{ __html: FALLBACK }} />
    </>
  );
}
