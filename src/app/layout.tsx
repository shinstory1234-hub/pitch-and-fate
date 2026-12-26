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
  title: 'PITCH & FATE — 미드코어 축구선수 커리어 시뮬레이션',
  description:
    'FM보다 가볍고, 기존 육성 게임보다 훨씬 깊은 1인 축구선수 커리어 전략 시뮬레이션. 전술 궁합, 빅매치 클러치, 3턴 계약 협상, 주간 시드 챌린지.',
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
