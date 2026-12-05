'use client';

import { useEffect, useState, type ReactNode } from 'react';
import type { TvData } from '@/lib/tv';

const CHECK = 30_000; // how often to ask for new posts
const TURN = 14_000; // how long each page stays up when a column has more than fits
const FIT = { announcements: 2, events: 4, items: 3 }; // posts per page in each column
const ZONE = 'America/New_York';
const STALE = 2 * 60 * 60_000; // weather older than this comes off the screen

function Column<T extends { id: string }>(props: {
  title: string;
  empty: string;
  list: T[];
  fit: number;
  turn: number;
  className?: string;
  children: (post: T) => ReactNode;
}) {
  const pages = Math.max(1, Math.ceil(props.list.length / props.fit));
  const page = props.turn % pages;
  const shown = props.list.slice(page * props.fit, (page + 1) * props.fit);
  return (
    <section className={'tv-col ' + (props.className || '')}>
      <h2>
        {props.title}
        {pages > 1 && (
          <span className="tv-pages">
            {page + 1} of {pages}
          </span>
        )}
      </h2>
      {shown.length === 0 && <p className="tv-empty">{props.empty}</p>}
      <div className="tv-list" key={page}>
        {shown.map((post) => (
          <article key={post.id}>{props.children(post)}</article>
        ))}
      </div>
    </section>
  );
}

export function TvBoard({ initial, address, qr }: { initial: TvData; address: string; qr: string }) {
  const [data, setData] = useState(initial);
  const [turn, setTurn] = useState(0);
  const [now, setNow] = useState<Date | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    (window as unknown as { tvLive: boolean }).tvLive = true;

    // A failed check keeps the last posts on screen and tries again, so a network drop never blanks the TV.
    const check = async () => {
      try {
        const res = await fetch('/api/tv', { cache: 'no-store' });
        if (!res.ok) throw new Error('status ' + res.status);
        const next: TvData = await res.json();
        if (next.version !== initial.version) return window.location.reload();
        // If the weather service is down, keep showing the last forecast received.
        setData((prev) => ({ ...next, weather: next.weather || prev.weather }));
        setOffline(false);
      } catch {
        setOffline(true);
      }
    };

    // Ask the browser not to dim or sleep the screen, where it supports that.
    const stayAwake = () => {
      if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {});
    };
    stayAwake();
    document.addEventListener('visibilitychange', stayAwake);

    setNow(new Date());
    const timers = [
      setInterval(check, CHECK),
      setInterval(() => setTurn((t) => t + 1), TURN),
      setInterval(() => setNow(new Date()), 5_000),
    ];
    return () => {
      timers.forEach(clearInterval);
      document.removeEventListener('visibilitychange', stayAwake);
    };
  }, [initial.version]);

  const weather = data.weather && (!now || now.getTime() - data.weather.at < STALE) ? data.weather : null;

  return (
    <div className="tv">
      <header className="tv-head">
        <img src="/sign.avif" alt="Penn Oaks Seasonal Campsites" />
        <h1>Bulletin board</h1>
        {weather && (
          <p className="tv-now">
            <b>{weather.now.temp}°</b>
            <span>
              {weather.now.summary}
              <small>Leeper. {weather.now.wind}</small>
            </span>
          </p>
        )}
        {now && (
          <p className="tv-clock">
            <b>{now.toLocaleTimeString('en-US', { timeZone: ZONE, hour: 'numeric', minute: '2-digit' })}</b>
            {now.toLocaleDateString('en-US', { timeZone: ZONE, weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
        )}
      </header>

      <Column title="Announcements" empty="No announcements right now." list={data.announcements} fit={FIT.announcements} turn={turn} className="tv-news">
        {(p) => (
          <>
            <h3>{p.title}</h3>
            <p className="tv-body">{p.body}</p>
            <p className="tv-meta">{p.meta}</p>
          </>
        )}
      </Column>

      <Column title="Coming up" empty="Nothing on the calendar yet." list={data.events} fit={FIT.events} turn={turn} className="tv-events">
        {(p) => (
          <>
            <p className="tv-date">
              {p.month}
              <b>{p.day}</b>
            </p>
            <div>
              <h3>{p.title}</h3>
              <p className="tv-meta">{p.where}</p>
            </div>
          </>
        )}
      </Column>

      <Column title="Buy, sell, lost and found" empty="Nothing posted yet." list={data.items} fit={FIT.items} turn={turn} className="tv-items">
        {(p) => (
          <>
            <h3>
              <span className={'tv-tag tv-tag-' + p.kind}>{p.label}</span>
              {p.title}
              {p.price && <span className="tv-price">{p.price}</span>}
            </h3>
            <p className="tv-body">{p.body}</p>
            <p className="tv-meta">{p.contact}</p>
          </>
        )}
      </Column>

      <div className="tv-foot">
        <div className="tv-qr" dangerouslySetInnerHTML={{ __html: qr }} />
        <p>
          Scan to add an event or post an item from your phone
          <b>{address}</b>
        </p>
        {offline && <p className="tv-offline">No connection. Showing the last posts received.</p>}
        {weather && !offline && (
          <div className="tv-forecast">
            {weather.next.slice(0, 3).map((p) => (
              <p key={p.name}>
                {p.name}
                <b>
                  {p.label} {p.temp}°
                </b>
                <span>{p.summary}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
