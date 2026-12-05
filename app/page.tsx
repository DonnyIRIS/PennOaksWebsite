import Link from 'next/link';
import { CATEGORIES, clock, dayParts, getBoard, visible, when } from '@/lib/board';
import { FORECAST_LINK, getWeather } from '@/lib/weather';
import { Shell, Sign } from '@/components/ui';
import './weather.css';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [board, weather] = await Promise.all([getBoard(), getWeather()]);
  const news = visible(board, 'announcements').slice(0, 3);
  const events = visible(board, 'events').slice(0, 4);
  const items = visible(board, 'classifieds').slice(0, 4);
  return (
    <Shell home>
      <div className="hero">
        <div className="roadsign">
          <Sign />
        </div>
        <div className="ground" />
        <h1>Campground bulletin board</h1>
        <p className="lede">Read the news, check the calendar, and post what you are selling, giving away, or missing.</p>
      </div>

      <section className="weather" aria-labelledby="weather-title">
        {weather ? (
          <>
            <div className="weather-now">
              <b>{weather.now.temp}°</b>
              <div>
                <h2 id="weather-title">Weather in Leeper</h2>
                <p>
                  {weather.now.summary}. {weather.now.wind}
                  {weather.now.rain >= 20 && ', ' + weather.now.rain + '% chance of rain or snow'}.
                </p>
              </div>
            </div>
            <ul className="weather-next">
              {weather.next.map((p) => (
                <li key={p.name}>
                  <span>{p.name}</span>
                  <span>{p.summary}</span>
                  <b>
                    {p.label} {p.temp}°
                  </b>
                </li>
              ))}
            </ul>
            <p className="weather-note">
              National Weather Service forecast, checked {weather.updated}. <a href={FORECAST_LINK}>Full forecast</a>
            </p>
          </>
        ) : (
          <>
            <h2 id="weather-title">Weather in Leeper</h2>
            <p className="weather-note">
              The forecast is not loading right now. <a href={FORECAST_LINK}>See it at weather.gov</a>
            </p>
          </>
        )}
      </section>

      <section className="board">
        <h2>
          <Link href="/announcements">Announcements</Link>
        </h2>
        {news.length === 0 && <p className="empty">No announcements right now.</p>}
        <ul className="rows">
          {news.map((p) => (
            <li key={p.id}>
              <Link href={'/announcements#p-' + p.id}>{p.title}</Link>
              <span>{when(p.createdAt)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="board">
        <h2>
          <Link href="/events">Events</Link>
        </h2>
        {events.length === 0 && (
          <p className="empty">
            Nothing on the calendar yet. <Link href="/events">Add an event</Link>
          </p>
        )}
        <ul className="rows">
          {events.map((p) => (
            <li key={p.id}>
              <Link href={'/events#p-' + p.id}>{p.title}</Link>
              <span>{[dayParts(p.date!).short, clock(p.time)].filter(Boolean).join(', ')}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="board">
        <h2>
          <Link href="/classifieds">Buy, sell, lost and found</Link>
        </h2>
        {items.length === 0 && (
          <p className="empty">
            Nothing posted yet. <Link href="/classifieds">Post an item</Link>
          </p>
        )}
        <ul className="rows">
          {items.map((p) => (
            <li key={p.id}>
              <Link href={'/classifieds#p-' + p.id}>{p.title}</Link>
              <span>{[CATEGORIES[p.category!], p.price].filter(Boolean).join(', ')}</span>
            </li>
          ))}
        </ul>
      </section>

      {board.rentals.length > 0 && (
        <section className="board">
          <h2>
            <Link href="/rentals">Vrbo rentals</Link>
          </h2>
          <ul className="rows">
            {board.rentals.slice(0, 4).map((r) => (
              <li key={r.id}>
                <Link href={'/rentals#r-' + r.id}>{r.title}</Link>
                <span>{r.note}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="board">
        <h2>
          <Link href="/info">Camp info</Link>
        </h2>
        <ul className="rows">
          {board.info.map((s) => (
            <li key={s.id}>
              <Link href={'/info#s-' + s.id}>{s.title}</Link>
            </li>
          ))}
        </ul>
      </section>
    </Shell>
  );
}
