import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

export const alt = "Edu Platform — maktablar uchun ta'lim platformasi";
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Havola Telegram va ijtimoiy tarmoqlarda ulashilganda chiqadigan rasm
export default async function Image() {
  const logo = await readFile(join(process.cwd(), 'public/logo-white.png'), 'base64');
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 80,
          background: '#2B44D6',
          color: 'white',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/png;base64,${logo}`} alt="" height={115} />
        <div style={{ display: 'flex', fontSize: 72, lineHeight: 1.15 }}>
          Testlar, jonli darslar va hisobotlar bir platformada
        </div>
        <div style={{ display: 'flex', fontSize: 34, opacity: 0.85 }}>
          1–11-sinflar uchun · edu-platform.uz
        </div>
      </div>
    ),
    size
  );
}
