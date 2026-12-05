import { readFile } from 'fs/promises';
import path from 'path';
import { ImageResponse } from 'next/og';

// The home screen icon, drawn to match the road sign: green panel, pinstripe, gold slab lettering.
// It is drawn once when the site is built, at whatever size is asked for.
export async function brandIcon(size: number) {
  const font = await readFile(path.join(process.cwd(), 'node_modules/@fontsource/zilla-slab/files/zilla-slab-latin-700-normal.woff'));
  const u = size / 180;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', padding: 12 * u, background: '#22392e' }}>
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            border: 3 * u + 'px solid #74a85f',
            borderRadius: 30 * u,
            color: '#e3bb77',
            fontFamily: 'Zilla Slab',
            fontSize: 52 * u,
            lineHeight: 1,
          }}
        >
          <div>PENN</div>
          <div style={{ marginTop: 4 * u }}>OAKS</div>
        </div>
      </div>
    ),
    { width: size, height: size, fonts: [{ name: 'Zilla Slab', data: font, weight: 700, style: 'normal' }] },
  );
}
