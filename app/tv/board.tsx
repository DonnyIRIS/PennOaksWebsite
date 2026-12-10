'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { TvData } from '@/lib/tv';

const CHECK = 30_000; // how often to ask for new posts
const SPEED = 0.7; // how fast a full column scrolls, in lines of text per second (slow enough to read)
const ZONE = 'America/New_York';
const STALE = 2 * 60 * 60_000; // weather older than this comes off the screen

// One column of the board. When its posts do not all fit, the list scrolls slowly upward and
// starts again from the top without a gap; when they fit, it stays still.
function Column<T extends { id: string }>(props: {
  title: string;
  empty: string;
  list: T[];
  className?: string;
  children: (post: T) => ReactNode;
}) {
  const view = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLDivElement>(null);
  const [seconds, setSeconds] = useState(0); // time for one full pass; 0 means everything fits

  useEffect(() => {
    const measure = () => {
      const box = view.current;
      const list = first.current;
      if (!box || !list) return;
      const line = parseFloat(getComputedStyle(box).fontSize) || 16;
      const tall = list.offsetHeight;
      setSeconds(tall > box.clientHeight + 1 ? Math.max(10, Math.round(tall / (line * SPEED))) : 0);
    };
    measure();
    // Text gets taller or shorter once the board's own fonts arrive, so measure again then.
    document.fonts?.ready.then(measure).catch(() => {});
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [props.list]);

  const posts = (copy: boolean) => (
    <div className="tv-list" ref={copy ? undefined : first} aria-hidden={copy || undefined}>
      {props.list.map((post) => (
        <article key={post.id}>{props.children(post)}</article>
      ))}
    </div>
  );

  return (
    <section className={'tv-col ' + (props.className || '')}>
      <h2>
        {props.title}
        {seconds > 0 && <span className="tv-pages">{props.list.length} in all</span>}
      </h2>
      {props.list.length === 0 && <p className="tv-empty">{props.empty}</p>}
      <div className="tv-view" ref={view}>
        <div className={seconds ? 'tv-track tv-rolling' : 'tv-track'} style={seconds ? { animationDuration: seconds + 's' } : undefined}>
          {posts(false)}
          {/* A second copy follows the first, so the end of the list runs straight into its start. */}
          {seconds > 0 && posts(true)}
        </div>
      </div>
    </section>
  );
}

export function TvBoard({ initial, address, qr, test }: { initial: TvData; address: string; qr: string; test?: number }) {
  const [data, setData] = useState(initial);
  const [now, setNow] = useState<Date | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    (window as unknown as { tvLive: boolean }).tvLive = true;

    // A failed check keeps the last posts on screen and tries again, so a network drop never blanks the TV.
    const check = async () => {
      try {
        const res = await fetch(test ? '/api/tv?test=' + test : '/api/tv', { cache: 'no-store' });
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
      setInterval(() => setNow(new Date()), 5_000),
    ];
    return () => {
      timers.forEach(clearInterval);
      document.removeEventListener('visibilitychange', stayAwake);
    };
  }, [initial.version, test]);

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

      <Column title="Announcements" empty="No announcements right now." list={data.announcements} className="tv-news">
        {(p) => (
          <>
            <h3>{p.title}</h3>
            <p className="tv-body">{p.body}</p>
            <p className="tv-meta">{p.meta}</p>
          </>
        )}
      </Column>

      <Column title="Coming up" empty="Nothing on the calendar yet." list={data.events} className="tv-events">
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

      <Column title="Buy, sell, lost and found" empty="Nothing posted yet." list={data.items} className="tv-items">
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
        {data.wifi && (
          <>
            <div className="tv-qr" dangerouslySetInnerHTML={{ __html: data.wifi.qr }} />
            <p className="tv-wifi">
              Scan to join the Wi‑Fi
              <b>{data.wifi.name}</b>
            </p>
          </>
        )}
        {offline && <p className="tv-offline">No connection. Showing the last posts received.</p>}
        {Boolean(test) && !offline && <p className="tv-offline">Test announcements showing. They are not saved.</p>}
        {weather && !offline && !test && (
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
