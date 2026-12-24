/**
 * 홈과 리더 화면 상단에 공통으로 렌더링되는 반응형(360px 대응) 헤더 컴포넌트.
 */

import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-paper)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="text-base font-semibold tracking-tight text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700"
        >
          Insight Log
        </Link>
        <nav aria-label="주요 메뉴" className="flex items-center gap-4 text-sm">
          <Link
            href="/"
            className="text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700"
          >
            홈
          </Link>
          <span
            aria-disabled="true"
            title="Step 3에서 제공 예정"
            className="cursor-not-allowed text-[var(--ink-muted)]/60"
          >
            서재
          </span>
        </nav>
      </div>
    </header>
  );
}
