// 공용 PC 보호 규칙 (PRD F-02, F-21)
// - 브라우저에는 글자 정보·설정만 저장, 사진은 저장하지 않음
// - 2시간 동안 활동이 없거나, 다른 이름으로 입장하면 저장된 정보를 모두 지움
import { clearPhotos } from './photos';

const KEY = 'kdi-shorts.v1';
const IDLE_MS = 2 * 60 * 60 * 1000;

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s.lastActive || Date.now() - s.lastActive > IDLE_MS) { clear(false); return null; }
    return s;
  } catch (e) { return null; }
}

export function save(patch) {
  try {
    const cur = load() || {};
    const next = { ...cur, ...patch, lastActive: Date.now() };
    localStorage.setItem(KEY, JSON.stringify(next));
    return next;
  } catch (e) { return null; }
}

export function startSession({ code, name, sessionId, remaining, member }) {
  const cur = load();
  if (cur && cur.name && cur.name !== name) clear(false);
  return save({ code, name, sessionId, remaining, member: !!member });
}

// forget=true(기본): "작업 끝내기 · 내 정보 지우기" → 기억한 상호까지 지움
// forget=false: 2시간 자동 정리·다른 상호 입장 → 작업만 지우고 상호는 남김
export function clear(forget = true) {
  if (forget) forgetName();
  clearPhotos();
  try { localStorage.removeItem(KEY); } catch (e) { /* 저장소를 못 쓰는 환경 */ }
}

// 상호 기억하기 (다음 입장 때 자동으로 채움). 작업 시간(2시간)과 따로 보관하고, "지우기"로만 지움
const NAME_KEY = 'kdi-shorts.name';
export function rememberName(name) { try { localStorage.setItem(NAME_KEY, name); } catch (e) { /* 저장소 없음 */ } }
export function recallName() { try { return localStorage.getItem(NAME_KEY) || ''; } catch (e) { return ''; } }
export function forgetName() { try { localStorage.removeItem(NAME_KEY); } catch (e) { /* 저장소 없음 */ } }
