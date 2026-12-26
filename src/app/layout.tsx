import type { Metadata } from 'next';
import { Barlow_Condensed, Noto_Sans_KR } from 'next/font/google';
import './globals.css';

const notoSansKr = Noto_Sans_KR({
  variable: '--font-sans-kr',
  subsets: ['latin'],
  weight: ['400', '500', '700', '900'],
});

const barlowCondensed = Barlow_Condensed({
  variable: '--font-display',
  subsets: ['latin'],
  weight: ['600', '700', '800'],
});

export const metadata: Metadata = {
  title: 'PITCH & FATE — 1인 축구선수 커리어 전략 시뮬레이션',
  description:
    '전술 궁합, 2D 빅매치 클러치, 3턴 바이아웃 협상, 주간 시드 챌린지로 증명하는 1인 축구선수 커리어 시뮬레이션.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className={`${notoSansKr.variable} ${barlowCondensed.variable}`}>
      <body>{children}</body>
    </html>
  );
}
