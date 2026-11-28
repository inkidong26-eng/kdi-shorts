// 앱 정보 (홈 화면 설치용) → /manifest.webmanifest
export default function manifest() {
  return {
    id: '/',
    name: 'KDI SHORTS · 홍보 쇼츠 영상 바로 만들기',
    short_name: 'KDI SHORTS',
    description: '이제 내 생각이 영상이 돼요. 사진만 넣으면 홍보 쇼츠 영상이 완성돼요.',
    lang: 'ko',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#EEF2F7',
    theme_color: '#08408C',
    categories: ['business', 'productivity', 'photo'],
    icons: [
      { src: '/app-icon/192', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/app-icon/512', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/app-icon/maskable', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // 안드로이드: 다른 앱의 '공유'에서 음악·사진·영상을 KDI SHORTS로 보내기
    share_target: {
      action: '/share-in',
      method: 'POST',
      enctype: 'multipart/form-data',
      params: { title: 'title', text: 'text', url: 'url', files: [{ name: 'files', accept: ['audio/*', 'image/*', 'video/*', '.mp3', '.m4a', '.wav'] }] },
    },
    shortcuts: [
      { name: '새 쇼츠 만들기', short_name: '새 쇼츠', url: '/store', icons: [{ src: '/app-icon/192', sizes: '192x192' }] },
    ],
    screenshots: [
      { src: '/opengraph-image', sizes: '1200x630', type: 'image/png', form_factor: 'wide', label: 'KDI SHORTS 입장 화면' },
      { src: '/app-shot', sizes: '390x844', type: 'image/png', form_factor: 'narrow', label: 'KDI SHORTS 휴대폰 화면' },
    ],
  };
}
