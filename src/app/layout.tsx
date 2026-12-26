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
  title: 'PITCH & FATE — 축구선수 커리어 게임',
  description:
    '포지션과 역할을 고르고, 시즌마다 훈련·이적·계약 협상을 선택해 은퇴까지 커리어를 진행하는 축구선수 육성 게임.',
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
