// 광고 금지·주의 표현 목록 (PRD F-06). 단어를 추가할 때는 이 파일만 고치면 돼요.
// 이 목록은 법률 자문을 대신하지 않아요.
export const BANNED = {
  common: ['최고', '최상', '1위', '일등', '넘버원', '100%', '백퍼센트', '보장', '확실한 효과', '무조건', '완벽', '유일', '최저가', '부작용 없'],
  health: ['치료', '완치', '예방', '특효', '질병', '병이 낫', '암', '당뇨', '혈압', '면역력 강화', '다이어트 효과', '살 빠', '디톡스', '처방'],
  cosmetics: ['주름 제거', '미백 효과 보장', '여드름 치료', '아토피', '피부 재생', '세포 재생', '의사 추천', '약사 추천', '병원 추천', '의약품'],
};
// 업종(한글 이름·분류)에 맞는 목록 고르기
export function bannedFor(industry) {
  const s = String(industry || '');
  const list = [...BANNED.common];
  if (/화장품|뷰티|피부|미용|네일|헤어|에스테틱/.test(s)) list.push(...BANNED.cosmetics, ...BANNED.health);
  if (/건강|식품|농|특산|가공|약|한의|병원|의원|헬스|필라테스|요가|음식|카페|베이커리|정육|반찬/.test(s)) list.push(...BANNED.health);
  return [...new Set(list)];
}
// 글 속 금지 표현 찾기 (한글은 단어 경계가 없어 '포함'으로 검사, '암'은 낱말로만)
export function findBanned(text, list) {
  const t = String(text || '');
  return list.filter((w) => (w === '암' ? /(^|[\s,.!?])암([\s,.!?]|$|을|이|에)/.test(t) : t.includes(w)));
}
