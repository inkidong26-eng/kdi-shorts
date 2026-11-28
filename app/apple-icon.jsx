// 휴대폰 홈 화면 아이콘
import { ImageResponse } from 'next/og';
import { logoDataUri } from '../lib/logo';
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';
export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#08408C' }}>
      <img src={logoDataUri('#ffffff')} width={136} height={60} />
    </div>, size);
}
