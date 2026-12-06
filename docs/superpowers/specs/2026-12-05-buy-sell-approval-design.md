# Buy & sell approval with admin emails: design

Date: 2026-12-05. Asked for by Don: "For buy and sell it should have admin approval. Have it send a email to
the admin and add emails for admins."

## Intent
Nothing a camper posts on the Buy & sell tab should reach the public board or the TV until the campground has
looked at it. Admins should hear about a waiting post by email instead of having to check the site.

## What Don decided
- Buy & sell posts need approval before they show.
- An email goes to the admin when a post is waiting.
- Admins get email addresses on the site.
- Email is sent through Resend (free plan: 3,000 a month, 100 a day), set up from Vercel's Marketplace.

## Calls made by Claude (shown to Don before building, not corrected)
- Everything on the Buy & sell tab waits, including lost and found.
- Posts made by signed-in staff go straight up.
- Approve and reject happen on the admin page after sign-in. The email only links there, because mail scanners
  open links on their own and a one-tap approve link would approve posts unread.
- Any signed-in staff member (admin or moderator) can approve or reject; email goes only to admins.
- Events and announcements are unchanged.
- The person who posted sees their own waiting post, tagged "Waiting for approval", in the browser they posted from.
- A failed or missing email never blocks or loses a post; it still waits on the admin page.
- A "Send a test email" button on the admin page, so the mail setup can be checked without posting.

## Goals
- Waiting posts appear nowhere public: not the Buy & sell page, the home page, or the TV board.
- Owner and every admin account can have an email address; admins edit them on the admin page.
- One email per waiting post, to every admin address, with the post text and a link to `/admin`.

## Non-goals
- Approval for events or announcements. Email to the person who posted. Email to moderators. Photos.

## Anti-goals
- A post lost or shown early because the mail service is down or slow.
- Email addresses or waiting posts showing to the public.

## Approaches for sending mail
1. **Resend over its HTTP API (chosen).** One `fetch`, no new package. Free at this volume. Don installs it from
   Vercel's Marketplace, which puts the key in the project, and adds DNS records at GoDaddy for pennoaks.org.
2. Microsoft 365 through Graph. Mail from a real pennoaks.org mailbox, but needs an Entra app registration and
   three secrets typed into Vercel. More setup for the same result.
3. No email, only a count on the admin page. Does not meet the request.

## Constraints
- No new npm packages. Board data stays in the single `board.json` document; new fields are optional so the
  existing document loads unchanged.
- Settings: `RESEND_API_KEY` (from Resend), optional `MAIL_FROM` (default `Penn Oaks Campground <board@pennoaks.org>`).
- Publishing follows the usual rule: preview first, production only when Don says publish.

## Added the same evening: site number and phone
Don: "Require site number and phone", and, asked who should see them, "Both on the post".
- The Buy & sell form asks campers for a site number and a phone number; both are required and both show on the
  post (and so on the TV board and in the approval email) as "Reach me: Site 12, 814-555-0100".
- They replace the old optional "How to reach you" box. Older posts keep whatever they had.
- A phone needs at least ten digits and only digits, spaces and `( ) + . - x`. "Site 12" and "#12" are stored as "12".
- Staff posts can leave both blank. Events and announcements are unchanged.
