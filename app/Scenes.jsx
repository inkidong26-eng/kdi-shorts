// 예시 미리보기용 그림 (실제 사진 대신 코드로 그린 장면) — 허브밭 / 크림 병
export function SceneField() {
  return (
    <svg viewBox="0 0 200 380" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true">
      <defs>
        <linearGradient id="sfSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#C9D8E6" /><stop offset="1" stopColor="#EEF0E6" /></linearGradient>
        <linearGradient id="sfFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8FA79A" /><stop offset="1" stopColor="#A9BBA8" /></linearGradient>
        <linearGradient id="sfNear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5E7F55" /><stop offset="1" stopColor="#34502F" /></linearGradient>
        <radialGradient id="sfSun" cx="0.75" cy="0.18" r="0.5"><stop offset="0" stopColor="#FFF6D8" stopOpacity=".9" /><stop offset="1" stopColor="#FFF6D8" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="200" height="380" fill="url(#sfSky)" />
      <rect width="200" height="380" fill="url(#sfSun)" />
      <path d="M0 150 C40 120 70 135 100 118 C135 100 165 125 200 112 V220 H0z" fill="url(#sfFar)" opacity=".8" />
      <path d="M0 185 C50 160 90 178 130 160 C160 148 185 158 200 152 V380 H0z" fill="url(#sfNear)" />
      {Array.from({ length: 9 }).map((_, r) => (
        <path key={r} d={`M${-20 + r * 4} ${215 + r * 19} Q100 ${200 + r * 17} ${220 - r * 3} ${212 + r * 19}`} stroke="#86A56E" strokeWidth={3 + r * 0.6} fill="none" opacity={0.55} strokeLinecap="round" />
      ))}
      {Array.from({ length: 26 }).map((_, i) => {
        const x = (i * 37) % 200, y = 230 + ((i * 53) % 140);
        return <g key={i}><path d={`M${x} ${y} q2 -9 0 -16`} stroke="#4E7140" strokeWidth="1.6" fill="none" /><circle cx={x} cy={y - 16} r={1.8 + (i % 3) * 0.6} fill={i % 4 ? '#B9A6D9' : '#F2E8C9'} /></g>;
      })}
      <rect width="200" height="380" fill="#0B2F66" opacity=".06" />
    </svg>
  );
}

export function SceneJar() {
  return (
    <svg viewBox="0 0 200 380" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true">
      <defs>
        <linearGradient id="sjBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#EDE6DA" /><stop offset=".62" stopColor="#D9CDB9" /><stop offset=".62" stopColor="#9B7A55" /><stop offset="1" stopColor="#6E5238" /></linearGradient>
        <linearGradient id="sjGlass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#F7F3EC" /><stop offset=".45" stopColor="#FFFFFF" /><stop offset="1" stopColor="#E3DACB" /></linearGradient>
        <linearGradient id="sjLid" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#9C8466" /><stop offset=".5" stopColor="#C8B08E" /><stop offset="1" stopColor="#8A7154" /></linearGradient>
        <radialGradient id="sjLight" cx=".8" cy=".1" r=".7"><stop offset="0" stopColor="#FFF8E6" stopOpacity=".95" /><stop offset="1" stopColor="#FFF8E6" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="200" height="380" fill="url(#sjBg)" />
      <rect width="200" height="380" fill="url(#sjLight)" />
      {Array.from({ length: 6 }).map((_, i) => <path key={i} d={`M0 ${248 + i * 22} H200`} stroke="#5A4330" strokeWidth=".8" opacity=".35" />)}
      <path d="M118 140 q30 -30 52 -6 q-26 8 -52 6z" fill="#7C9B63" opacity=".9" />
      <path d="M150 120 q14 -24 34 -10 q-18 10 -34 10z" fill="#93AF79" />
      <path d="M128 132 q22 -6 40 -16" stroke="#56743F" strokeWidth="1.4" fill="none" />
      <ellipse cx="100" cy="300" rx="62" ry="10" fill="#3F2E1F" opacity=".35" />
      <rect x="44" y="196" width="112" height="104" rx="14" fill="url(#sjGlass)" />
      <rect x="40" y="176" width="120" height="30" rx="8" fill="url(#sjLid)" />
      <rect x="58" y="226" width="84" height="48" rx="4" fill="#FBF8F2" stroke="#CDBFA8" />
      <text x="100" y="246" textAnchor="middle" fontSize="11" fontWeight="700" fill="#5D4A34" fontFamily="serif">HERBAL</text>
      <text x="100" y="262" textAnchor="middle" fontSize="7" fill="#8A755B" fontFamily="serif">MOISTURE CREAM</text>
      <rect x="50" y="202" width="8" height="90" rx="4" fill="#FFFFFF" opacity=".7" />
      <path d="M22 318 q16 -12 30 2 q-16 6 -30 -2z" fill="#8CAA72" />
      <path d="M150 322 q14 -14 32 -2 q-16 8 -32 2z" fill="#7C9B63" />
      <circle cx="40" cy="340" r="3" fill="#F2E8C9" /><circle cx="170" cy="345" r="2.5" fill="#B9A6D9" />
    </svg>
  );
}
