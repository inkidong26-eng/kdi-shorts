// 브라우저 탭 아이콘 (남색 바탕 + 흰 KDI 로고)
import { ImageResponse } from 'next/og';
import { logoDataUri } from '../lib/logo';
export const size = { width: 64, height: 64 };
export const contentType = 'image/png';
export default function Icon() {
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#08408C', borderRadius: 14 }}>
      <img src={logoDataUri('#ffffff')} width={54} height={24} />
    </div>, size);
}
