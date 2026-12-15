import './globals.css';
import KakaoEscape from './KakaoEscape';
import SwRegister from './SwRegister';

export const metadata = {
  metadataBase: new URL('https://shorts.kdi.run'),
  title: 'KDI SHORTS · 홍보 쇼츠 영상 바로 만들기',
  description: '이제 내 생각이 영상이 돼요. 사진만 넣으면 자막·음악·장면 전환까지 AI가 알아서 만들어요.',
  openGraph: {
    title: 'KDI SHORTS · 홍보 쇼츠 영상 바로 만들기',
    description: '이제 내 생각이 영상이 돼요',
    url: 'https://shorts.kdi.run',
    siteName: 'KDI SHORTS',
    locale: 'ko_KR',
    type: 'website',
  },
  twitter: { card: 'summary_large_image' },
  applicationName: 'KDI SHORTS',
  appleWebApp: { capable: true, title: 'KDI SHORTS', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
};

export const viewport = { themeColor: '#08408C', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&display=swap" rel="stylesheet" />
        {/* 글자 크기 (보통·크게·아주 크게): 화면이 그려지기 전에 적용 */}
        <script dangerouslySetInnerHTML={{ __html: "try{var f=localStorage.getItem('kdi-fs');if(f)document.documentElement.dataset.fs=f}catch(e){}" }} />
      </head>
      <body><KakaoEscape />{children}<SwRegister /></body>
    </html>
  );
}
