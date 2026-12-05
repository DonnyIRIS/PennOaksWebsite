import Link from 'next/link';
import { getBoard, when } from '@/lib/board';
import { currentStaff, OWNER } from '@/lib/auth';
import { Flash, Remove, Shell, type Query } from '@/components/ui';

export const metadata = { title: 'Manage the board', robots: { index: false } };

const ROLES = { admin: 'Admin', moderator: 'Moderator' } as const;

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const [q, me] = await Promise.all([searchParams, currentStaff()]);
  if (!me) {
    return (
      <Shell>
        <h1>Manage the board</h1>
        <Flash q={q} />
        <form method="post" action="/api/admin" className="panel">
          <input type="hidden" name="action" value="login" />
          <label>
            Username
            <input name="username" required maxLength={24} autoComplete="username" autoCapitalize="none" autoCorrect="off" />
          </label>
          <label>
            Password
            <input type="password" name="password" required maxLength={100} autoComplete="current-password" />
          </label>
          <button type="submit">Sign in</button>
        </form>
      </Shell>
    );
  }

  const board = await getBoard();
  const admin = me.role === 'admin';
  const posts = [...board.posts].sort((a, b) => b.createdAt - a.createdAt);
  return (
    <Shell>
      <h1>Manage the board</h1>
      <Flash q={q} />
      <p>
        Signed in as <b>{me.username}</b> ({ROLES[me.role]}). Every post on the site now shows a Remove link for you, and you
        can post announcements from the <Link href="/announcements">Announcements</Link> page.
      </p>

      {admin && (
        <>
          <h2>Accounts</h2>
          <p>Admins can do everything on this page. Moderators can remove posts and post announcements.</p>
          <ul className="rows">
            <li>
              <span>
                <b>{OWNER.username}</b>
                <br />
                Admin, signs in with the owner passcode
              </span>
            </li>
            {board.accounts.map((a) => (
              <li key={a.id}>
                <span>
                  <b>{a.username}</b>
                  <br />
                  {ROLES[a.role]}, added {when(a.createdAt)}
                </span>
                {a.id !== me.id && (
                  <form method="post" action="/api/admin" className="remove">
                    <input type="hidden" name="action" value="account-delete" />
                    <input type="hidden" name="id" value={a.id} />
                    <button type="submit" className="quiet">
                      Delete account
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          <form method="post" action="/api/admin" className="panel">
            <input type="hidden" name="action" value="account-add" />
            <label>
              New username
              <input name="username" required minLength={3} maxLength={24} autoComplete="off" autoCapitalize="none" autoCorrect="off" />
            </label>
            <label>
              Password, 8 characters or more
              <input type="password" name="password" required minLength={8} maxLength={100} autoComplete="new-password" />
            </label>
            <label>
              Role
              <select name="role" defaultValue="moderator">
                <option value="moderator">Moderator</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <button type="submit">Add account</button>
          </form>

          <h2>Who can post announcements</h2>
          <form method="post" action="/api/admin" className="panel">
            <input type="hidden" name="action" value="settings" />
            <label className="check">
              <input type="checkbox" name="openAnnouncements" defaultChecked={board.settings.openAnnouncements} />
              Let anyone post announcements. When this is off, only admins and moderators can.
            </label>
            <button type="submit">Save setting</button>
          </form>

          <h2>Camp info sections</h2>
          {board.info.map((s) => (
            <form key={s.id} method="post" action="/api/admin" className="panel">
              <input type="hidden" name="id" value={s.id} />
              <label>
                Section title
                <input name="title" required maxLength={60} defaultValue={s.title} />
              </label>
              <label>
                Text
                <textarea name="body" rows={6} maxLength={4000} defaultValue={s.body} />
              </label>
              <div className="actions">
                <button type="submit" name="action" value="info-save">
                  Save section
                </button>
                <button type="submit" name="action" value="info-delete" className="quiet">
                  Delete section
                </button>
              </div>
            </form>
          ))}
          <form method="post" action="/api/admin" className="panel">
            <input type="hidden" name="action" value="info-save" />
            <label>
              New section title
              <input name="title" required maxLength={60} placeholder="Quiet hours, Wi-Fi, Season dates" />
            </label>
            <label>
              Text
              <textarea name="body" rows={4} maxLength={4000} />
            </label>
            <button type="submit">Add section</button>
          </form>
        </>
      )}

      <h2>All posts</h2>
      {posts.length === 0 && <p className="empty">No posts yet.</p>}
      <ul className="rows">
        {posts.map((p) => (
          <li key={p.id}>
            <span>
              <b>{p.title}</b>
              <br />
              {p.section}, {p.byAdmin ? 'staff' : p.name}, {when(p.createdAt)}
            </span>
            <Remove id={p.id} back="/admin" />
          </li>
        ))}
      </ul>

      {me.id !== OWNER.id && (
        <>
          <h2>Change your password</h2>
          <form method="post" action="/api/admin" className="panel">
            <input type="hidden" name="action" value="password" />
            <label>
              Current password
              <input type="password" name="current" required maxLength={100} autoComplete="current-password" />
            </label>
            <label>
              New password, 8 characters or more
              <input type="password" name="next" required minLength={8} maxLength={100} autoComplete="new-password" />
            </label>
            <button type="submit">Change password</button>
          </form>
        </>
      )}

      <form method="post" action="/api/admin" className="signout">
        <input type="hidden" name="action" value="logout" />
        <button type="submit" className="quiet">
          Sign out
        </button>
      </form>
    </Shell>
  );
}
