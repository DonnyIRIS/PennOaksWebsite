# Vrbo bookings on the site: design

Date: 2026-12-05. Asked for by Don: "can we have the site link to vrbo and look at the bookings for it?"

## What Don decided
- He is the Vrbo host for every rental that will be listed, so he can copy each listing's calendar link himself.
- Both audiences see bookings: visitors see booked dates only; staff see the fuller list on the admin page.

## Approach
Vrbo gives a host a private "Export calendar" link per listing (an iCalendar feed). The site stores that link on the
rental, reads it on the server, and shows the booked stretches. This was the only route found: Vrbo's booking API is
offered to software partners, not individual hosts. The site reads only; it never books or changes anything.

## Calls made by Claude
- The link is optional per rental and is typed on the admin page with the rest of the rental. Only vrbo.com and
  homeaway.com addresses are accepted, and the link is never shown on a public page.
- Visitors get a "Booked dates" list on the rental's card: stays that touch are joined, no names, at most 12 stretches,
  the coming 18 months. Staff get a "Vrbo bookings" section on the admin page with each stay, its nights, and whatever
  label Vrbo puts on it (unknown until a real link is pasted; it may or may not include a guest name).
- Each calendar is fetched at most every 30 minutes; a failed one is left alone for 5 minutes and the card says the
  calendar is not loading. A calendar problem never breaks the page.
- A list of date ranges, not a month grid. A grid can come later if Don wants it.

## Not tested
Against a real Vrbo link. Tested with a stand-in calendar: 32 checks (joining, year display, past and far-future
stays left out, names and links never public, broken calendars, service down).
