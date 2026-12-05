import { getBoard } from '@/lib/board';
import { Shell } from '@/components/ui';

export const metadata = { title: 'Camp info' };
export const dynamic = 'force-dynamic';

// Phone numbers typed as 814-555-1234 become tap-to-call links.
function Linked({ text }: { text: string }) {
  return (
    <>
      {text.split(/([0-9]{3}-[0-9]{3}-[0-9]{4})/).map((part, i) =>
        i % 2 ? (
          <a key={i} href={'tel:' + part}>
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}

export default async function Page() {
  const board = await getBoard();
  return (
    <Shell current="/info">
      <h1>Camp info</h1>
      {board.info.length === 0 && <p className="empty">Camp info has not been added yet.</p>}
      {board.info.map((s) => (
        <section key={s.id} id={'s-' + s.id} className="info">
          <h2>{s.title}</h2>
          <p className="body">
            <Linked text={s.body} />
          </p>
        </section>
      ))}
    </Shell>
  );
}
