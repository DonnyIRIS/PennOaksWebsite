# Penn Oaks Campground bulletin board

The website for Penn Oaks Campground: announcements, an events calendar, camp info, a buy/sell and
lost-and-found board, a list of Vrbo rentals, a TV display, and the weather for Leeper, PA.

- Live site: https://pennoakscamp.org (moved from pennoaks.org in December 2026; the old address is
  switched off and answers "no longer in use", see `next.config.mjs`)
- TV display: https://pennoakscamp.org/tv
- Vrbo rentals: https://pennoakscamp.org/rentals (staff add the listings from the admin page)
- Buy & sell: a camper's post waits until staff approve it on the admin page. Campers give a site
  number and a phone number, which show on the post. Admins with an email address on the admin page
  get a message for each waiting post.
- Staff sign-in: https://pennoakscamp.org/admin, also the "Admin login" tab in the top menu

On an iPhone, open the site in Safari, tap Share, then "Add to Home Screen" to get a Penn Oaks icon
that opens the board full screen.

## How it is built

- Next.js (App Router), hosted on Vercel as the project `penn-oaks-campground`.
- Posts, camp info and staff accounts live in one JSON document in Vercel Blob. Running locally,
  they go in `.data/board.json` instead.
- Weather comes from the National Weather Service (api.weather.gov). It is free and needs no key.
- The road-sign logo and site icon are stored as text parts in `assets/` and rebuilt by
  `scripts/assets.mjs` before each build.
- The home screen icon is drawn at build time by `lib/brand-icon.tsx`.

## Settings kept in Vercel, not in this repository

| Name | What it is |
| --- | --- |
| `ADMIN_PASSCODE` | Password for the `owner` sign-in on `/admin` (8 characters or more) |
| `SESSION_SECRET` | Signs sign-in cookies and form tokens |
| `BLOB_READ_WRITE_TOKEN` | Access to the Blob store that holds the board |
| `RESEND_API_KEY` | Key for Resend (resend.com), which sends the approval emails. Without it no email goes out; posts still wait for approval |
| `MAIL_FROM` | Optional. The sender of those emails. Default: `Penn Oaks Campground <board@pennoakscamp.org>` |

## Running it on your own computer

```
npm install
npm run dev
```

Then open http://localhost:3000. Without the settings above, sign-in is off and the board starts empty.

## Publishing

This repository is a copy of the code that is live. Vercel does not deploy from it automatically;
the site is published by uploading the files to the Vercel project.
