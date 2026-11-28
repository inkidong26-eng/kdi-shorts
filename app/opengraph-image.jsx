// 카톡·문자 공유 미리보기 그림 (1200×630) — 배포할 때 한 번 그려서 저장됨
import { ImageResponse } from 'next/og';
import { logoDataUri } from '../lib/logo';

export const alt = 'KDI SHORTS · 홍보 쇼츠 영상 바로 만들기';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const TEXT = 'SHORTS홍보쇼츠영상바로만들기이제내생각이돼요shorts.kdi.run아침마다피부가당기시나요?공방에서정성껏지리산허브공방30%할인▶ ';

const FONT_CSS = process.env.OG_FONT_CSS || 'https://fonts.googleapis.com/css2';
async function loadFont(weight) {
  const css = await (await fetch(`${FONT_CSS}?family=Noto+Sans+KR:wght@${weight}&text=${encodeURIComponent(TEXT)}`)).text();
  const m = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/);
  if (!m) throw new Error('font not found');
  return (await fetch(m[1])).arrayBuffer();
}

const abs = (o) => ({ position: 'absolute', display: 'flex', ...o });

function Play({ s }) {
  return (
    <svg width={s} height={s} viewBox="0 0 10 10"><path d="M3 1.8 L8.4 5 L3 8.2 Z" fill="#fff" /></svg>
  );
}
function Star({ s, c, x, y, o = 1 }) {
  return (
    <div style={abs({ left: x, top: y, opacity: o })}>
      <svg width={s} height={s} viewBox="0 0 10 10"><path d="M5 0 C5.6 3.6 6.4 4.4 10 5 C6.4 5.6 5.6 6.4 5 10 C4.4 6.4 3.6 5.6 0 5 C3.6 4.4 4.4 3.6 5 0 Z" fill={c} /></svg>
    </div>
  );
}

function Phone({ w, x, y, rot, bg, cap, sub, sticker, op = 1 }) {
  const h = w * 1.9;
  return (
    <div style={abs({ left: x, top: y, width: w, height: h, padding: w * 0.045, borderRadius: w * 0.13, background: '#1B2433', transform: `rotate(${rot}deg)`, opacity: op, boxShadow: '0 20px 50px rgba(0,0,0,.35)' })}>
      <div style={{ position: 'relative', display: 'flex', width: '100%', height: '100%', borderRadius: w * 0.1, overflow: 'hidden', backgroundImage: bg }}>
        <div style={abs({ left: 0, right: 0, top: h * 0.1, flexDirection: 'column', alignItems: 'center', color: '#fff', fontSize: w * 0.085, fontWeight: 900, lineHeight: 1.25, textShadow: '0 1px 2px #0B2F66, 0 0 3px #0B2F66' })}>{(cap || []).map((l) => <span key={l}>{l}</span>)}</div>
        <div style={abs({ left: w * 0.225, top: h * 0.4 - w * 0.275, width: w * 0.55, height: w * 0.55, borderRadius: 999, background: 'rgba(255,255,255,.55)', alignItems: 'center', justifyContent: 'center' })}><Play s={w * 0.34} /></div>
        {sticker ? (
          <div style={abs({ left: w * 0.32, top: h * 0.6, width: w * 0.34, height: w * 0.34, borderRadius: 999, background: '#E0322B', color: '#fff', fontSize: w * 0.075, fontWeight: 900, lineHeight: 1.1, alignItems: 'center', justifyContent: 'center', textAlign: 'center', transform: 'rotate(-8deg)', flexDirection: 'column' })}><span>30%</span><span>할인</span></div>
        ) : null}
        {sub ? <div style={abs({ left: 0, right: 0, bottom: w * 0.16, justifyContent: 'center', color: '#fff', fontSize: w * 0.06, fontWeight: 700 })}>{sub}</div> : null}
        <div style={abs({ left: w * 0.06, right: w * 0.06, bottom: w * 0.08, height: w * 0.03, borderRadius: 9, background: 'rgba(255,255,255,.4)' })}>
          <div style={{ display: 'flex', width: '62%', height: '100%', borderRadius: 9, background: '#FFD84D' }} />
        </div>
      </div>
    </div>
  );
}

function Film({ x, y, w, h, rot }) {
  const holes = [];
  for (let i = 14; i < w; i += 48) {
    holes.push(<div key={'t' + i} style={abs({ left: i, top: h * 0.12, width: 22, height: 17, borderRadius: 3, background: 'rgba(255,255,255,.55)' })} />);
    holes.push(<div key={'b' + i} style={abs({ left: i, bottom: h * 0.12, width: 22, height: 17, borderRadius: 3, background: 'rgba(255,255,255,.55)' })} />);
  }
  for (let i = 20; i < w; i += h * 0.7) holes.push(<div key={'f' + i} style={abs({ left: i, top: h * 0.3, width: h * 0.55, height: h * 0.4, borderRadius: 4, background: 'rgba(255,255,255,.12)' })} />);
  return <div style={abs({ left: x, top: y, width: w, height: h, background: '#061F45', opacity: 0.85, transform: `rotate(${rot}deg)`, overflow: 'hidden' })}>{holes}</div>;
}

export default async function OG() {
  // 글꼴을 못 받아도 배포가 멈추지 않게: 글자 없이 로고·주소·화면 그림만 그림
  const fonts = await Promise.all([loadFont(700), loadFont(900)]).catch(() => null);
  const T = (el) => (fonts ? el : null);
  return new ImageResponse(
    <div style={{ width: 1200, height: 630, display: 'flex', position: 'relative', overflow: 'hidden', fontFamily: 'KR', backgroundImage: 'radial-gradient(circle at 85% 20%, #1557B0, #08408C 55%, #0B2F66)' }}>
      <div style={abs({ left: 0, top: 0, width: 1200, height: 630, backgroundImage: 'radial-gradient(circle, rgba(255,255,255,.10) 1.6px, transparent 1.8px)', backgroundSize: '26px 26px' })} />
      <div style={abs({ left: 700, top: -260, width: 700, height: 700, borderRadius: 999, backgroundImage: 'radial-gradient(circle, rgba(61,139,255,.45), rgba(61,139,255,0) 70%)' })} />
      <div style={abs({ left: -220, top: 300, width: 600, height: 600, borderRadius: 999, backgroundImage: 'radial-gradient(circle, rgba(255,216,77,.18), rgba(255,216,77,0) 70%)' })} />
      <Film x={560} y={300} w={900} h={120} rot={-14} />
      <Star s={34} c="#FFD84D" x={560} y={80} />
      <Star s={26} c="#ffffff" x={1120} y={530} o={0.7} />
      <Star s={22} c="#FFD84D" x={640} y={530} o={0.6} />

      <div style={abs({ left: 72, top: 64, alignItems: 'center', gap: 18 })}>
        <img src={logoDataUri('#ffffff')} width={141} height={62} />
        {T(<span style={{ color: '#FFD84D', fontSize: 40, fontWeight: 900, letterSpacing: 3 }}>SHORTS</span>)}
      </div>
      {T(<div style={abs({ left: 72, top: 190, flexDirection: 'column', color: '#fff', fontSize: 76, fontWeight: 900, lineHeight: 1.22 })}>
        <span>홍보 쇼츠 영상</span>
        <span style={{ color: '#FFD84D' }}>바로 만들기</span>
      </div>)}
      {T(<div style={abs({ left: 74, top: 410, color: '#D5E2F5', fontSize: 36, fontWeight: 700 })}>이제 내 생각이 영상이 돼요</div>)}
      <div style={abs({ left: 72, bottom: 58, background: '#FFD84D', color: '#0B2F66', borderRadius: 999, padding: '6px 22px', fontSize: 28, fontWeight: 900 })}>▶ shorts.kdi.run</div>

      <Phone w={190} x={755} y={175} rot={-8} bg="linear-gradient(160deg,#C9D6C3,#6F8F6A)" cap={fonts ? ['공방에서', '정성껏'] : []} op={0.95} />
      <Phone w={230} x={900} y={78} rot={6} bg="linear-gradient(160deg,#E6DCCB,#A68E6C)" cap={fonts ? ['아침마다 피부가', '당기시나요?'] : []} sub={fonts ? '지리산 허브공방' : ''} sticker={!!fonts} />
    </div>,
    fonts ? { ...size, fonts: [{ name: 'KR', data: fonts[0], weight: 700, style: 'normal' }, { name: 'KR', data: fonts[1], weight: 900, style: 'normal' }] } : size,
  );
}
