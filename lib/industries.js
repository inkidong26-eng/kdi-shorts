// 업종 목록 (대분류 10개 + 세부 업종 55개 + 직접 입력) — 업종을 고르면 분위기·목소리·배경음·예시 자막·Gemini 장면이 함께 맞춰짐
// mood: calm|lively|luxe|cute|trendy|warm · voice: Gemini 목소리 이름 · gem: Gemini 도우미 장면 종류(food|cosmetics|farm|shop|service|stay)
// 업종을 추가하거나 고칠 때는 이 파일만 고치면 돼요.

export const WARN = {
  alcohol: '주류 광고는 지나친 음주 권유나 청소년이 볼 수 있는 표현을 피해 주세요.',
  health: '건강식품은 "병이 낫는다·치료 효과" 같은 표현을 쓰면 안 돼요.',
  claim: '"수익 보장·100% 효과"처럼 결과를 장담하는 표현은 과장 광고가 될 수 있어요.',
};

export const GROUPS = [
  { id: 'g_food', icon: '🍚', label: '음식점', mood: 'lively', voice: 'Zubenelgenubi', gem: 'food', product: '우리 가게 대표 메뉴',
    suno: 'cozy neighborhood restaurant, warm kitchen',
    caps: ['오늘 점심, 여기 어때요?', '매일 아침 직접 장 본 재료로 만들어요', '한 입 먹으면 또 생각나는 맛', '정성 가득 한 그릇', '동네 단골이 먼저 찾는 집', '지금 바로 들러 주세요'],
    subs: [
      { id: 'korean', label: '한식·백반', mood: 'warm', voice: 'Sulafat', caps: ['집밥 같은 따뜻한 한 상', '반찬도 매일 새로 만들어요'] },
      { id: 'snack', label: '분식·김밥' },
      { id: 'chicken', label: '치킨·피자·버거', mood: 'trendy', suno: 'fun, energetic pop, crunchy fast food vibe' },
      { id: 'meat', label: '고깃집', suno: 'sizzling grill, energetic funk groove', product: '숯불에 굽는 대표 고기', caps: ['숯불에 바로 굽는 고기', '두툼하게 썰어 육즙 가득'] },
      { id: 'global', label: '중식·일식·양식', mood: 'luxe', voice: 'Orus' },
      { id: 'pub', label: '술집·포차', mood: 'trendy', warn: 'alcohol', suno: 'chill night city, groovy lo-fi', caps: ['퇴근길, 한잔하기 좋은 곳', '맛있는 안주가 가득해요'] },
      { id: 'delivery', label: '배달·도시락', voice: 'Rasalgethi', caps: ['따뜻하게 집 앞까지', '든든한 한 끼 도시락'] },
    ] },
  { id: 'g_cafe', icon: '☕', label: '카페·디저트', mood: 'warm', voice: 'Sulafat', gem: 'food', product: '우리 가게 대표 음료와 디저트',
    suno: 'cozy cafe, warm acoustic guitar',
    caps: ['오늘의 쉼표, 커피 한 잔', '직접 만든 디저트와 함께', '창가 자리가 제일 인기예요', '달콤한 시간을 선물하세요', '포장도 예쁘게 해 드려요', '동네 작은 카페로 놀러 오세요'],
    subs: [
      { id: 'cafe', label: '카페' },
      { id: 'bakery', label: '베이커리', product: '갓 구운 빵', caps: ['새벽부터 굽는 빵 냄새', '갓 구운 빵, 지금 나왔어요'] },
      { id: 'dessert', label: '디저트·케이크', mood: 'cute', voice: 'Erinome', product: '수제 케이크' },
      { id: 'ricecake', label: '떡·전통간식', mood: 'calm', voice: 'Gacrux', product: '정성껏 빚은 떡', suno: 'traditional, gentle gayageum and piano' },
    ] },
  { id: 'g_beauty', icon: '💄', label: '뷰티', mood: 'trendy', voice: 'Erinome', gem: 'service', product: '우리 가게 대표 시술',
    suno: 'stylish beauty salon, chic lo-fi beat',
    caps: ['나를 위한 작은 변화', '디자이너가 꼼꼼히 상담해 드려요', '이번 시즌 인기 스타일', '편안하게 쉬다 가세요', '예약하면 기다리지 않아요', '새로운 나를 만나 보세요'],
    subs: [
      { id: 'hair', label: '미용실', caps: ['봄맞이 새 스타일', '나에게 꼭 맞는 헤어'] },
      { id: 'barber', label: '바버샵', voice: 'Puck', suno: 'cool, confident hip-hop beat' },
      { id: 'nail', label: '네일·속눈썹', mood: 'cute' },
      { id: 'skin', label: '피부관리', mood: 'luxe', voice: 'Leda', warn: 'claim', suno: 'calm spa, soft ambient piano' },
      { id: 'cosmetic', label: '화장품·수제 공방', mood: 'luxe', voice: 'Callirrhoe', gem: 'cosmetics', product: '우리 공방 대표 제품',
        suno: 'natural handmade cosmetics, clean and fresh', caps: ['자연 원료로 직접 만들어요', '소량씩 정성껏 만든 제품'] },
    ] },
  { id: 'g_farm', icon: '🌾', label: '농특산물·식품', mood: 'warm', voice: 'Achird', gem: 'farm', product: '우리 농장 대표 농산물',
    suno: 'countryside farm, fresh morning',
    caps: ['햇살 받고 자란 우리 농산물', '산지에서 바로 보내 드려요', '농부가 정직하게 키웠어요', '맛있게 드시는 방법도 알려 드려요', '선물용 포장도 준비했어요', '지금 주문하세요'],
    subs: [
      { id: 'fruit', label: '과일·채소', mood: 'lively', caps: ['오늘 딴 신선한 과일', '달콤함이 가득해요'] },
      { id: 'seafood', label: '수산·축산', product: '신선한 대표 상품' },
      { id: 'jang', label: '장류·발효식품', mood: 'calm', voice: 'Gacrux', product: '정성껏 담근 장', caps: ['전통 방식 그대로 담갔어요', '오래 익혀 깊은 맛'] },
      { id: 'banchan', label: '반찬·밀키트', gem: 'food', product: '집밥 반찬' },
      { id: 'liquor', label: '전통주·음료', mood: 'luxe', warn: 'alcohol', product: '우리 술' },
      { id: 'healthfood', label: '건강식품', mood: 'calm', warn: 'health' },
    ] },
  { id: 'g_shop', icon: '🛍', label: '소매·쇼핑', mood: 'trendy', voice: 'Callirrhoe', gem: 'shop', product: '우리 가게 대표 상품',
    suno: 'bright shopping, upbeat pop',
    caps: ['이번 주 새로 들어왔어요', '직접 보고 고르세요', '선물하기 딱 좋아요', '사장님이 골라 온 추천 상품', '포장도 정성껏 해 드려요', '지금 매장에서 만나요'],
    subs: [
      { id: 'fashion', label: '옷·신발' },
      { id: 'flower', label: '꽃집', mood: 'luxe', voice: 'Leda', product: '오늘의 꽃다발', suno: 'elegant, soft strings and piano', caps: ['오늘의 꽃을 전해요', '마음을 담은 꽃다발'] },
      { id: 'goods', label: '소품·잡화', mood: 'cute' },
      { id: 'petgoods', label: '반려동물용품', mood: 'cute', voice: 'Achird' },
      { id: 'phone', label: '휴대폰·전자', voice: 'Puck' },
      { id: 'books', label: '문구·서점', mood: 'calm', voice: 'Achernar' },
    ] },
  { id: 'g_edu', icon: '📚', label: '교육·자기계발', mood: 'calm', voice: 'Iapetus', gem: 'service', product: '우리 수업',
    suno: 'hopeful, inspiring soft piano',
    caps: ['배우는 즐거움을 느껴 보세요', '처음이어도 괜찮아요', '눈높이에 맞춰 차근차근', '작은 변화가 큰 차이를 만들어요', '상담은 언제든 환영해요', '지금 시작해 보세요'],
    subs: [
      { id: 'academy', label: '학원·공부방', voice: 'Kore' },
      { id: 'coaching', label: '자기계발·코칭', warn: 'claim', caps: ['인생 2막, 무엇부터 시작할까요?', '나답게 사는 법을 함께 찾아요'] },
      { id: 'aidigital', label: 'AI·디지털 교육', mood: 'trendy', voice: 'Rasalgethi', caps: ['AI, 어렵지 않아요', '오늘 배워 내일 바로 써요'] },
      { id: 'license', label: '자격증·취업' },
      { id: 'language', label: '어학', mood: 'lively', voice: 'Callirrhoe' },
    ] },
  { id: 'g_fit', icon: '💪', label: '건강·운동', mood: 'lively', voice: 'Zubenelgenubi', gem: 'service', product: '우리 운동 프로그램',
    suno: 'energetic workout beat',
    caps: ['오늘도 한 걸음 더 건강하게', '혼자보다 함께하면 쉬워요', '초보자도 편하게 시작해요', '꾸준함이 답이에요', '체험 수업 신청 받아요', '지금 바로 시작하세요'],
    subs: [
      { id: 'gym', label: '헬스·PT' },
      { id: 'pilates', label: '필라테스·요가', mood: 'calm', voice: 'Leda', suno: 'calm, peaceful, soft ambient' },
      { id: 'taekwondo', label: '태권도·체육관', voice: 'Rasalgethi' },
      { id: 'golf', label: '골프·스크린', mood: 'luxe', voice: 'Orus' },
    ] },
  { id: 'g_hobby', icon: '🎨', label: '취미·문화', mood: 'warm', voice: 'Leda', gem: 'service', product: '우리 클래스 작품',
    suno: 'playful, ukulele and acoustic guitar',
    caps: ['처음이어도 괜찮아요, 2시간이면 완성', '주말에 나만의 작품 만들기', '손으로 만드는 즐거움', '친구와 함께 오면 더 좋아요', '원데이클래스 예약 받아요', '취미가 생기는 곳'],
    subs: [
      { id: 'craft', label: '공방 (도자기·가죽·향초)', caps: ['내 손으로 만든 단 하나', '흙을 만지며 쉬어 가요'] },
      { id: 'drawing', label: '그림·캘리그라피', mood: 'calm' },
      { id: 'music', label: '음악·악기' },
      { id: 'dance', label: '댄스·노래교실', mood: 'lively', voice: 'Zubenelgenubi', suno: 'fun, upbeat dance pop' },
      { id: 'photo', label: '사진·영상', mood: 'trendy' },
      { id: 'garden', label: '꽃꽂이·원예' },
      { id: 'club', label: '서예·바둑·독서모임', mood: 'calm', voice: 'Gacrux' },
    ] },
  { id: 'g_life', icon: '🔧', label: '생활 서비스', mood: 'calm', voice: 'Iapetus', gem: 'service', product: '우리 서비스',
    suno: 'trustworthy, clean, light acoustic',
    caps: ['믿고 맡기는 동네 전문가', '꼼꼼하게, 깔끔하게', '견적 상담은 무료예요', '약속 시간을 꼭 지켜요', '불편한 점, 바로 해결해 드려요', '지금 전화 주세요'],
    subs: [
      { id: 'laundry', label: '세탁·수선' },
      { id: 'interior', label: '인테리어·집수리', voice: 'Orus' },
      { id: 'moving', label: '이사·청소', mood: 'lively', voice: 'Achird' },
      { id: 'studio', label: '사진관', mood: 'warm', voice: 'Callirrhoe', caps: ['가족의 오늘을 남겨요', '자연스러운 미소 그대로'] },
      { id: 'car', label: '자동차 정비·세차', voice: 'Algenib' },
      { id: 'petcare', label: '반려동물 미용·호텔', mood: 'cute', voice: 'Erinome' },
    ] },
  { id: 'g_stay', icon: '🏡', label: '숙박·체험', mood: 'warm', voice: 'Achird', gem: 'stay', product: '우리 숙소',
    suno: 'relaxing nature, acoustic guitar, birds',
    caps: ['자연 속에서 쉬어 가세요', '창밖이 그림 같은 곳', '가족·친구와 특별한 하루', '사장님이 직접 안내해 드려요', '주말 예약 서두르세요', '추억을 만들러 오세요'],
    subs: [
      { id: 'pension', label: '펜션·민박' },
      { id: 'camping', label: '캠핑·글램핑', mood: 'lively' },
      { id: 'farmexp', label: '체험농장', mood: 'cute', product: '체험 프로그램', caps: ['아이와 함께 딸기 따기', '흙 만지며 배우는 하루'] },
      { id: 'tour', label: '관광·특산 체험' },
      { id: 'festival', label: '지역 축제·마을기업', mood: 'lively', voice: 'Rasalgethi' },
    ] },
];

export const CUSTOM = { id: 'custom', label: '직접 입력', icon: '✏️' };
const LEGACY = { food: 'korean', cosmetics: 'cosmetic', farm: 'jang' };
const FEMALE = ['Callirrhoe', 'Sulafat', 'Leda', 'Kore', 'Erinome', 'Achernar', 'Gacrux'];

// 업종 id → { group, sub } (예전 값 food/cosmetics/farm도 이어 줌)
export function findIndustry(id) {
  const k = LEGACY[id] || id;
  for (const g of GROUPS) for (const s of g.subs) if (s.id === k) return { group: g, sub: s };
  return null;
}

// 업종을 고르면 저장할 값들 (분위기·목소리·배경음·예시 자막). custom이면 직접 쓴 이름 사용
export function presetPatch(id, text) {
  const f = findIndustry(id);
  if (!f) {
    const name = (text || '').trim();
    return { industry: 'custom', industryText: name, mood: 'lively', voice: 'Callirrhoe', indKo: name || '직접 입력',
      sunoInd: 'friendly local small business', sampleCaps: [] };
  }
  const { group: g, sub: s } = f;
  return { industry: s.id, industryText: '', mood: s.mood || g.mood, voice: s.voice || g.voice, indKo: s.label,
    sunoInd: s.suno || g.suno, sampleCaps: [...(s.caps || []), ...g.caps] };
}

// Gemini 도우미에 넘길 장면 종류와 기본 제품 이름
export function gemFor(id) {
  const f = findIndustry(id);
  if (!f) return { kind: 'shop', product: '우리 가게 대표 상품' };
  return { kind: f.sub.gem || f.group.gem, product: f.sub.product || f.group.product };
}

export function warnFor(id) { const f = findIndustry(id); return f && f.sub.warn ? WARN[f.sub.warn] : ''; }
export function voiceGender(v) { if (v === 'male' || v === 'female') return v; if (/^my:[fm]:/.test(v || '')) return v.charAt(3) === 'f' ? 'female' : 'male'; return FEMALE.includes(v) ? 'female' : (v ? 'male' : 'female'); }
