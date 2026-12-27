import type { Metadata } from 'next';
import '@fontsource-variable/noto-sans-kr';
import './globals.css';

export const metadata: Metadata = {
  title: 'Pitch & Fate | 나의 축구 인생',
  description:
    '16세 첫 시즌부터 은퇴까지, 나만의 축구 인생을 만들어 보세요.',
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
