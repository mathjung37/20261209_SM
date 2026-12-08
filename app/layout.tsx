import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "행사자료 정리",
  description: "공문과 명단을 분석해 행사별 Google Sheets 탭을 만드는 학교 업무 도구",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
