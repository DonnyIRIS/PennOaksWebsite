# Buy & sell approval with admin emails: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Camper posts on the Buy & sell tab wait for staff approval, and every admin with an email address is told by email.

**Architecture:** A waiting post is an ordinary post with `pending: true`; `visible()` leaves those out, which hides them from every public page and the TV at once. Admin email addresses live on the accounts (and in `settings.ownerEmail` for the owner). Mail goes out through one `fetch` to Resend from `lib/mail.ts`.

**Tech Stack:** Next.js 16 App Router, TypeScript, Vercel Blob, Resend HTTP API.

**Spec:** `docs/superpowers/specs/2026-12-05-buy-sell-approval-design.md`

## Global Constraints
- No new npm packages.
- New board fields are optional: `Post.pending?`, `Account.email?`, `settings.ownerEmail?`.
- Settings: `RESEND_API_KEY`; optional `MAIL_FROM`, default `Penn Oaks Campground <board@pennoaks.org>`; `RESEND_API_URL` exists only so a local test can point at a stand-in.
- Mail failure never blocks, delays past 4 seconds, or loses a post.
- The project has no test runner. Each task is checked by the end-to-end script in Task 4 against a local server.

## Review Focus
- Mail service down or key missing: the post still waits on the admin page; the poster sees the normal "sent for approval" message.
- A second person (no cookie) loading `/classifieds`, `/`, `/tv` and `/api/tv` while a post waits: no trace of it.
- Email field given `not-an-address` or left blank: first is refused with a message, second clears the address.
- A newline or very long text in a post title: the email subject stays one line.
- A moderator account: can approve and reject, cannot edit email addresses or send the test email.

---

### Task 1: Board data
**Files:** Modify `lib/board.ts`
**Produces:**
- `Post.pending?: boolean`, `Account.email?: string`, `Board.settings.ownerEmail?: string`
- `visible(board, section)` excludes `pending` posts
- `waiting(board: Board): Post[]` pending posts, oldest first
- `validEmail(text: string): string` trimmed lower-case address, or `''` (pattern `^[^\s@]+@[^\s@]+\.[^\s@]+$`, at most 120 characters)
- `adminEmails(board: Board): string[]` owner address plus admin accounts' addresses, no duplicates
- `addPost(post, limits)` now resolves to `adminEmails` of the saved board

- [ ] Add the fields and functions above.
- [ ] `npx tsc --noEmit` passes.

### Task 2: Mail
**Files:** Create `lib/mail.ts`
**Produces:**
- `mailReady(): boolean` true when `RESEND_API_KEY` is set
- `sendMail(to: string[], subject: string, text: string): Promise<'sent' | 'off' | 'none' | 'failed'>` (`off` no key, `none` no recipients; 4 second timeout; never throws; subject collapsed to one line, at most 150 characters)
- `pendingNotice(post: Post): { subject: string; text: string }` subject `Buy & sell post waiting: <title>`; text has kind, title, price, details, name, contact, and `https://pennoaks.org/admin`

- [ ] Write the file. `npx tsc --noEmit` passes.

### Task 3: Routes and pages
**Files:** Modify `app/api/post/route.ts`, `app/api/admin/route.ts`, `components/ui.tsx`, `app/classifieds/page.tsx`, `app/admin/page.tsx`, `app/globals.css`
- [ ] Post route: a classifieds post from a non-staff visitor gets `pending: true`, mail is sent with `pendingNotice`, redirect is `/classifieds?pending=1#p-<id>`.
- [ ] Admin route, any staff: `post-approve` (id) clears `pending`, redirects `/admin?approved=1`.
- [ ] Admin route, admins only: `email-save` (id `owner` or an account id, `email`; blank clears, invalid fails with `email`); `email-test` sends to `adminEmails` and redirects `/admin?tested=1`, or fails with `noemail`, `mailoff`, `mail`; `account-add` takes an optional `email`.
- [ ] `ui.tsx`: messages `pending`, `approved`, `tested`, `email`, `noemail`, `mailoff`, `mail`; `Flash` reads `q.pending`, `q.approved`, `q.tested`; `Remove` takes an optional `label`; `PostItem` shows a "Waiting for approval" tag on pending posts; `Compose` tells campers the campground checks each Buy & sell post first.
- [ ] Classifieds page: the poster's own waiting posts show above the list; staff see a count with a link to `/admin#waiting`.
- [ ] Admin page: "Waiting for approval" section first (full post, Approve button, Reject link); "Approval emails" section for admins (one address form per admin including owner, a note when mail is not connected, test button); optional email on the add-account form; waiting posts marked in "All posts".
- [ ] `npm run build` passes.

### Task 4: End-to-end check
**Files:** Create `scripts/check-approval.sh` in the scratchpad (not in the repo)
- [ ] Start a stand-in mail endpoint and the site locally with `RESEND_API_URL` pointed at it.
- [ ] Assert, with curl: camper post redirects with `pending=1`; a cookie-less visitor sees no trace on `/classifieds`, `/`, `/api/tv`; the poster sees it tagged; one mail arrived with the right recipients and a one-line subject; approve makes it public; a second post rejected is gone; invalid email refused; blank email clears; moderator can approve but not `email-save`; with the mail endpoint stopped the post still waits; with no key the test button reports `mailoff`.
- [ ] Look at `/admin` and `/classifieds` at 390px and 1280px wide.

### Task 5: Preview
- [ ] Copy changed files to the repo clone, preview deployment on Vercel, compare SHAs. Production only on Don's word.
