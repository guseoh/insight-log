/**
 * InsightLog Next.js 루트 레이아웃 컴포넌트.
 * 한국어 문서 속성과 전역 스타일, 공통 헤더를 구성한다.
 */

import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/SiteHeader";
import "./globals.css";

export const metadata: Metadata = {
  title: "Insight Log",
  description: "개인 교양 독서·문장 주석·재방문 아카이브",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body className="min-h-screen font-sans text-[var(--ink-primary)]">
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
