import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "뉴콘텐츠기업지원센터 예약시스템",
  description: "뉴콘텐츠기업지원센터 시설 예약 및 운영 관리 시스템",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
