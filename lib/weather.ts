import { unstable_cache } from 'next/cache';

// Weather for Leeper, PA, from the National Weather Service (api.weather.gov).
// The service is free and needs no key; it only asks that requests say who is calling.
const POINT = '41.3703,-79.3048';
const TZ = 'America/New_York';
const HEADERS = { 'User-Agent': 'penn-oaks-campground.vercel.app (campground bulletin board)', Accept: 'application/geo+json' };

export const FORECAST_LINK = 'https://forecast.weather.gov/MapClick.php?lat=41.3703&lon=-79.3048';

export type Weather = {
  now: { temp: number; summary: string; wind: string; rain: number };
  next: { name: string; label: 'High' | 'Low'; temp: number; summary: string }[];
  updated: string;
  at: number;
};

type Period = {
  name: string;
  endTime: string;
  isDaytime: boolean;
  temperature: number;
  shortForecast: string;
  windSpeed: string;
  windDirection: string;
  probabilityOfPrecipitation?: { value: number | null };
};

async function ask(url: string) {
  const res = await fetch(url, { headers: HEADERS, cache: 'no-store', signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error('Weather service answered ' + res.status);
  return (await res.json()).properties;
}

// Which forecast grid square Leeper sits in. It almost never changes, so look it up once a day.
const grid = unstable_cache(
  async () => {
    const p = await ask('https://api.weather.gov/points/' + POINT);
    return { forecast: p.forecast as string, hourly: p.forecastHourly as string };
  },
  ['penn-oaks-weather-grid'],
  { revalidate: 86400 },
);

const load = unstable_cache(
  async (): Promise<Weather> => {
    const urls = await grid();
    const [hourly, daily] = await Promise.all([ask(urls.hourly), ask(urls.forecast)]);
    const hours = hourly.periods as Period[];
    const hour = hours.find((p) => Date.parse(p.endTime) > Date.now()) || hours[0];
    const calm = !hour.windSpeed || hour.windSpeed.startsWith('0 ');
    return {
      now: {
        temp: hour.temperature,
        summary: hour.shortForecast,
        wind: calm ? 'Calm' : 'Wind ' + hour.windDirection + ' ' + hour.windSpeed,
        rain: hour.probabilityOfPrecipitation?.value || 0,
      },
      next: (daily.periods as Period[]).slice(0, 4).map((p) => ({
        name: p.name,
        label: p.isDaytime ? 'High' : 'Low',
        temp: p.temperature,
        summary: p.shortForecast,
      })),
      updated: new Date().toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }),
      at: Date.now(),
    };
  },
  ['penn-oaks-weather-2'],
  { revalidate: 900 },
);

// Never lets a weather outage break a page: the page shows a short note or leaves the weather off.
// After a failed lookup it waits two minutes before asking again, because the TV screen checks
// every 30 seconds and should not pile requests onto a service that is already struggling.
let failedAt = 0;

export async function getWeather(): Promise<Weather | null> {
  if (Date.now() - failedAt < 120_000) return null;
  try {
    return await load();
  } catch {
    failedAt = Date.now();
    return null;
  }
}
