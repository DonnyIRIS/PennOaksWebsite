import { merged, nights, span, type Booking } from '@/lib/bookings';
import './bookings.css';

// What visitors see on a rental: busy stretches only, never who booked.
export function PublicBookings({ list }: { list: Booking[] | null }) {
  const busy = list ? merged(list) : [];
  return (
    <div className="booked">
      <h3>Booked dates</h3>
      {list === null && <p className="note">The booking calendar is not loading right now. Check Vrbo for open dates.</p>}
      {list !== null && busy.length === 0 && <p className="note">Nothing is booked in the coming months.</p>}
      {busy.length > 0 && (
        <ul>
          {busy.slice(0, 12).map((b) => (
            <li key={b.start}>{span(b)}</li>
          ))}
        </ul>
      )}
      {busy.length > 12 && <p className="note">And {busy.length - 12} more later on.</p>}
      {list !== null && <p className="note">The second date is checkout day. Vrbo has the final word on what is open.</p>}
    </div>
  );
}

// What staff see on the admin page: each stay, its length, and the label Vrbo gives it.
export function StaffBookings({ list, linked }: { list: Booking[] | null; linked: boolean }) {
  if (!linked) return <p className="note">No Vrbo calendar link saved for this rental yet.</p>;
  if (list === null) return <p className="note">The calendar could not be read just now. Check the link, or try again in a few minutes.</p>;
  if (list.length === 0) return <p className="note">No bookings coming up.</p>;
  return (
    <ul className="rows">
      {list.map((b) => (
        <li key={b.start + b.end}>
          <span>
            <b>{span(b)}</b>
            <br />
            {nights(b)} {nights(b) === 1 ? 'night' : 'nights'}
          </span>
          <span>{b.label}</span>
        </li>
      ))}
    </ul>
  );
}
