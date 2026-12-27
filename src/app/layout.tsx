import type { Metadata } from 'next';
import '@fontsource-variable/noto-sans-kr';
import './globals.css';

export const metadata: Metadata = {
  title: 'Pitch & Fate | 축구 감독',
  description:
    '인천 파도의 감독으로 경기 흐름을 읽고 선수를 영입해 프리미어 리그 우승에 도전하세요.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
