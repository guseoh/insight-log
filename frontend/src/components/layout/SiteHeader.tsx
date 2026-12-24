"use client";

/**
 * 홈·서재·리더 화면 상단에 공통으로 렌더링되는 반응형(360px 대응) 헤더 컴포넌트.
 * Next.js 16 {@code cacheComponents: true} 규칙을 준수하기 위해 {@code usePathname()} 사용부를
 * {@link Suspense} 경계 안으로 분리한다.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

function HeaderNavLinks() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isLibrary = pathname.startsWith("/library");

  return (
    <nav aria-label="주요 메뉴" className="flex items-center gap-4 text-sm">
      <Link
        href="/"
        aria-current={isHome ? "page" : undefined}
        className={`transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700 ${
          isHome
            ? "font-semibold text-[var(--ink-primary)]"
            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        }`}
      >
        홈
      </Link>
      <Link
        href="/library"
        aria-current={isLibrary ? "page" : undefined}
        className={`transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700 ${
          isLibrary
            ? "font-semibold text-[var(--ink-primary)]"
            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        }`}
      >
        서재
      </Link>
    </nav>
  );
}

function HeaderNavFallback() {
  return (
    <nav aria-label="주요 메뉴" className="flex items-center gap-4 text-sm">
      <Link href="/" className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]">
        홈
      </Link>
      <Link href="/library" className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]">
        서재
      </Link>
    </nav>
  );
}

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
        <Suspense fallback={<HeaderNavFallback />}>
          <HeaderNavLinks />
        </Suspense>
      </div>
    </header>
  );
}
