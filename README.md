# Penn Oaks Campground bulletin board

The website for Penn Oaks Campground: announcements, an events calendar, camp info, a buy/sell and
lost-and-found board, a TV display, and the weather for Leeper, PA.

- Live site: https://penn-oaks-campground.vercel.app
- TV display: https://penn-oaks-campground.vercel.app/tv
- Staff sign-in: https://penn-oaks-campground.vercel.app/admin

## How it is built

- Next.js (App Router), hosted on Vercel as the project `penn-oaks-campground`.
- Posts, camp info and staff accounts live in one JSON document in Vercel Blob. Running locally,
  they go in `.data/board.json` instead.
- Weather comes from the National Weather Service (api.weather.gov). It is free and needs no key.
- The road-sign logo and site icon are stored as text parts in `assets/` and rebuilt by
  `scripts/assets.mjs` before each build.

## Settings kept in Vercel, not in this repository

| Name | What it is |
| --- | --- |
| `ADMIN_PASSCODE` | Password for the `owner` sign-in on `/admin` (8 characters or more) |
| `SESSION_SECRET` | Signs sign-in cookies and form tokens |
| `BLOB_READ_WRITE_TOKEN` | Access to the Blob store that holds the board |

## Running it on your own computer

```
npm install
npm run dev
```

Then open http://localhost:3000. Without the settings above, sign-in is off and the board starts empty.

## Publishing

This repository is a copy of the code that is live. Vercel does not deploy from it automatically;
the site is published by uploading the files to the Vercel project.
