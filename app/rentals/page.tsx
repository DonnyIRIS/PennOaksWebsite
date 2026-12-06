import { getBoard } from '@/lib/board';
import { getBookings } from '@/lib/bookings';
import { PublicBookings } from '@/components/bookings';
import { Shell } from '@/components/ui';

export const metadata = { title: 'Vrbo rentals' };
export const dynamic = 'force-dynamic';

export default async function Page() {
  const { rentals } = await getBoard();
  const bookings = await Promise.all(rentals.map((r) => getBookings(r.calendar)));
  return (
    <Shell current="/rentals">
      <h1>Vrbo rentals</h1>
      {rentals.length === 0 ? (
        <p className="empty">
          No rentals are listed right now. Call <a href="tel:814-744-3621">814-744-3621</a> to ask about places to stay.
        </p>
      ) : (
        <p>Rentals listed on Vrbo. Open one to see photos, check dates and book.</p>
      )}
      {rentals.map((r, i) => (
        <article key={r.id} id={'r-' + r.id} className="rental">
          <h2>{r.title}</h2>
          {r.note && <p className="where">{r.note}</p>}
          {r.body && <p className="body">{r.body}</p>}
          {r.calendar && <PublicBookings list={bookings[i]} />}
          <a className="button" href={r.url} target="_blank" rel="noopener noreferrer">
            See it on Vrbo
          </a>
        </article>
      ))}
      {rentals.length > 0 && <p className="note">Booking and payment happen on Vrbo, not on this site.</p>}
    </Shell>
  );
}
