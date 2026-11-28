// 설치 창 미리보기(휴대폰 세로, 390×844). 넓은 화면용은 카톡 미리보기(/opengraph-image)를 그대로 씀
import { ImageResponse } from 'next/og';
import { logoDataUri } from '../../lib/logo';

export const dynamic = 'force-static';
const TEXT = 'SHORTS홍보쇼츠영상바로만들기이제내생각이돼요아침마다피부가당기시나요?지리산허브공방30%할인▶shorts.kdi.run ';
const FONT_CSS = process.env.OG_FONT_CSS || 'https://fonts.googleapis.com/css2';
async function loadFont(weight) {
  const css = await (await fetch(`${FONT_CSS}?family=Noto+Sans+KR:wght@${weight}&text=${encodeURIComponent(TEXT)}`)).text();
  const m = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/);
  if (!m) throw new Error('font not found');
  return (await fetch(m[1])).arrayBuffer();
}
const abs = (o) => ({ position: 'absolute', display: 'flex', ...o });

export async function GET() {
  const fonts = await Promise.all([loadFont(700), loadFont(900)]).catch(() => null);
  const T = (el) => (fonts ? el : null);
  const size = { width: 390, height: 844 };
  return new ImageResponse(
    <div style={{ width: 390, height: 844, display: 'flex', position: 'relative', overflow: 'hidden', fontFamily: 'KR', backgroundImage: 'radial-gradient(circle at 80% 15%, #1557B0, #08408C 55%, #0B2F66)' }}>
      <div style={abs({ left: 0, top: 0, width: 390, height: 844, backgroundImage: 'radial-gradient(circle, rgba(255,255,255,.10) 1.4px, transparent 1.6px)', backgroundSize: '20px 20px' })} />
      <div style={abs({ left: -60, top: 560, width: 560, height: 70, background: '#061F45', opacity: 0.85, transform: 'rotate(-14deg)' })} />
      <div style={abs({ left: 28, top: 40, alignItems: 'center', gap: 10 })}>
        <img src={logoDataUri('#ffffff')} width={82} height={36} />
        {T(<span style={{ color: '#FFD84D', fontSize: 24, fontWeight: 900, letterSpacing: 2 }}>SHORTS</span>)}
      </div>
      {T(<div style={abs({ left: 28, top: 110, flexDirection: 'column', color: '#fff', fontSize: 38, fontWeight: 900, lineHeight: 1.25 })}>
        <span>홍보 쇼츠 영상</span><span style={{ color: '#FFD84D' }}>바로 만들기</span>
      </div>)}
      {T(<div style={abs({ left: 30, top: 222, color: '#D5E2F5', fontSize: 20, fontWeight: 700 })}>이제 내 생각이 영상이 돼요</div>)}
      <div style={abs({ left: 95, top: 290, width: 200, height: 390, padding: 9, borderRadius: 26, background: '#1B2433', transform: 'rotate(5deg)', boxShadow: '0 20px 50px rgba(0,0,0,.35)' })}>
        <div style={{ position: 'relative', display: 'flex', width: '100%', height: '100%', borderRadius: 20, overflow: 'hidden', backgroundImage: 'linear-gradient(160deg,#E6DCCB,#A68E6C)' }}>
          {T(<div style={abs({ left: 0, right: 0, top: 36, flexDirection: 'column', alignItems: 'center', color: '#fff', fontSize: 17, fontWeight: 900, lineHeight: 1.3, textShadow: '0 1px 2px #0B2F66' })}><span>아침마다 피부가</span><span>당기시나요?</span></div>)}
          <div style={abs({ left: 46, top: 120, width: 100, height: 100, borderRadius: 999, background: 'rgba(255,255,255,.55)', alignItems: 'center', justifyContent: 'center' })}>
            <svg width={44} height={44} viewBox="0 0 10 10"><path d="M3 1.8 L8.4 5 L3 8.2 Z" fill="#08408C" /></svg>
          </div>
          {T(<div style={abs({ left: 63, top: 240, width: 66, height: 66, borderRadius: 999, background: '#E0322B', color: '#fff', fontSize: 14, fontWeight: 900, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', transform: 'rotate(-8deg)' })}><span>30%</span><span>할인</span></div>)}
          {T(<div style={abs({ left: 0, right: 0, bottom: 30, justifyContent: 'center', color: '#fff', fontSize: 12, fontWeight: 700 })}>지리산 허브공방</div>)}
          <div style={abs({ left: 11, right: 11, bottom: 16, height: 6, borderRadius: 9, background: 'rgba(255,255,255,.4)' })}><div style={{ display: 'flex', width: '62%', height: '100%', borderRadius: 9, background: '#FFD84D' }} /></div>
        </div>
      </div>
      <div style={abs({ left: 28, bottom: 48, background: '#FFD84D', color: '#0B2F66', borderRadius: 999, padding: '6px 18px', fontSize: 18, fontWeight: 900 })}>▶ shorts.kdi.run</div>
    </div>,
    fonts ? { ...size, fonts: [{ name: 'KR', data: fonts[0], weight: 700, style: 'normal' }, { name: 'KR', data: fonts[1], weight: 900, style: 'normal' }] } : size,
  );
}
