import type { Metadata } from 'next';
import '@fontsource-variable/noto-sans-kr';
import '@fontsource/barlow-condensed/latin-800.css';
import './globals.css';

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
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
