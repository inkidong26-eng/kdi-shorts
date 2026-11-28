// 홈 화면 아이콘: /app-icon/192, /app-icon/512, /app-icon/maskable(안드로이드 둥근 자르기용 여백)
import { ImageResponse } from 'next/og';
import { logoDataUri, LOGO_W, LOGO_H } from '../../../lib/logo';

export const dynamic = 'force-static';
export function generateStaticParams() { return [{ size: '192' }, { size: '512' }, { size: 'maskable' }]; }

export async function GET(_req, { params }) {
  const { size } = await params;
  const mask = size === 'maskable';
  const px = mask ? 512 : size === '192' ? 192 : 512;
  const w = Math.round(px * (mask ? 0.56 : 0.76));
  const h = Math.round((w * LOGO_H) / LOGO_W);
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#08408C', borderRadius: mask ? 0 : px * 0.2 }}>
      <img src={logoDataUri('#ffffff')} width={w} height={h} />
    </div>,
    { width: px, height: px, headers: { 'Cache-Control': 'public, max-age=86400' } },
  );
}
