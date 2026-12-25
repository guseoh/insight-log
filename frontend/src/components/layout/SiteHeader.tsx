"use client";

/**
 * 홈·서재·노트·캘린더·리더 화면 상단에 공통으로 렌더링되는 반응형(360px 대응) 헤더 컴포넌트.
 * Next.js 16 {@code cacheComponents: true} 규칙을 준수하기 위해 {@code usePathname()} 사용부를
 * {@link Suspense} 경계 안으로 분리한다.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const NAV_ITEMS = [
  { href: "/", label: "홈", match: (path: string) => path === "/" },
  { href: "/library", label: "서재", match: (path: string) => path.startsWith("/library") },
  { href: "/notes", label: "노트", match: (path: string) => path.startsWith("/notes") },
  { href: "/calendar", label: "캘린더", match: (path: string) => path.startsWith("/calendar") },
] as const;

function HeaderNavLinks() {
  const pathname = usePathname();

  return (
    <nav aria-label="주요 메뉴" className="flex shrink-0 items-center gap-3 text-sm sm:gap-4">
      {NAV_ITEMS.map((item) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700 ${
              active
                ? "font-semibold text-[var(--ink-primary)]"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function HeaderNavFallback() {
  return (
    <nav aria-label="주요 메뉴" className="flex shrink-0 items-center gap-3 text-sm sm:gap-4">
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="whitespace-nowrap text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-paper)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link
          href="/"
          className="whitespace-nowrap text-base font-semibold tracking-tight text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700"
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
