"use client";

/**
 * 데스크톱 상단 내비게이션 바 기반 웹 애플리케이션 셸 컴포넌트.
 * 좌측 사이드바 없이 56px 상단 바(브랜드, 메뉴, 빠른 검색 Ctrl+K, URL 가져오기, 라이트/다크/시스템 테마 전환)로
 * 전 화면에 최대 가로 공간을 제공한다.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useTheme, type ThemePreference } from "@/components/theme/ThemeProvider";
import { CommandPaletteModal } from "./CommandPaletteModal";
import {
  BrandLogoIcon,
  CalendarIcon,
  HomeIcon,
  LibraryIcon,
  LinkIcon,
  MonitorIcon,
  MoonIcon,
  NotesIcon,
  SearchIcon,
  SunIcon,
} from "./Icons";
import { UrlImportModal } from "./UrlImportModal";

const NAV_ITEMS = [
  { href: "/", label: "홈", icon: HomeIcon, match: (p: string) => p === "/" },
  { href: "/library", label: "서재", icon: LibraryIcon, match: (p: string) => p.startsWith("/library") },
  { href: "/notes", label: "노트", icon: NotesIcon, match: (p: string) => p.startsWith("/notes") },
  { href: "/passages", label: "문장", icon: LibraryIcon, match: (p: string) => p === "/passages" },
  { href: "/calendar", label: "캘린더", icon: CalendarIcon, match: (p: string) => p.startsWith("/calendar") },
] as const;

const THEME_OPTIONS: ReadonlyArray<{ value: ThemePreference; label: string; icon: typeof SunIcon }> = [
  { value: "light", label: "라이트", icon: SunIcon },
  { value: "dark", label: "다크", icon: MoonIcon },
  { value: "system", label: "시스템", icon: MonitorIcon },
];

function AppShellInner({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { preference, setPreference } = useTheme();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [urlModalOpen, setUrlModalOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--bg-app)]">
      <header className="sticky top-0 z-30 h-14 w-full shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-1 whitespace-nowrap px-2 sm:px-4 xl:px-6">
          {/* 좌측: 브랜드 + 상단 주 메뉴 */}
          <div className="flex items-center gap-1 xl:gap-5">
            <Link
              href="/"
              aria-label="Insight Log" className="hidden sm:flex items-center gap-2.5 text-[var(--ink-primary)] transition-opacity hover:opacity-85"
            >
              <BrandLogoIcon className="h-6 w-6 shrink-0" />
              <span className="hidden xl:inline text-[15px] font-bold tracking-tight">Insight Log</span>
            </Link>

            <nav aria-label="주 내비게이션" className="flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active = item.match(pathname);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-w-9 flex-col sm:flex-row items-center gap-0.5 sm:gap-1.5 rounded-lg px-1 xl:px-3 py-1.5 text-[11px] sm:text-[13.5px] transition-colors ${
                      active
                        ? "bg-[var(--bg-subtle)] font-semibold text-[var(--ink-primary)]"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* 우측: 빠른 검색 + URL 가져오기 + 테마 전환 */}
          <div className="flex items-center gap-1 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex xl:w-[190px] items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-1.5 text-xs text-[var(--ink-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            >
              <span className="flex items-center gap-2">
                <SearchIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="sr-only lg:not-sr-only">검색 · 이동</span>
              </span>
              <kbd className="hidden xl:block rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setUrlModalOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
            >
              <LinkIcon className="h-3.5 w-3.5" />
              <span className="sr-only md:not-sr-only">URL 추가</span>
            </button>

            <details className="relative">
              <summary className="cursor-pointer list-none rounded-lg border border-[var(--border-subtle)] px-2 py-1.5 text-xs">테마</summary>
            <div
              role="radiogroup"
              aria-label="테마 선택"
              className="absolute right-0 top-10 flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-1 shadow-lg"
            >
              {THEME_OPTIONS.map((option) => {
                const active = preference === option.value;
                const Icon = option.icon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    title={option.label}
                    onClick={e => { setPreference(option.value); e.currentTarget.closest("details")?.removeAttribute("open"); }}
                    className={`rounded-md p-1.5 transition-colors ${
                      active
                        ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[var(--shadow-sm)]"
                        : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                );
              })}
            </div>
            </details>
          </div>
        </div>
      </header>

      <div className="min-w-0 flex-1">{children}</div>

      <CommandPaletteModal open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <UrlImportModal open={urlModalOpen} onClose={() => setUrlModalOpen(false)} />
    </div>
  );
}

function AppShellFallback({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--bg-app)]">
      <header className="sticky top-0 z-30 h-14 w-full shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AppShellFallback>{children}</AppShellFallback>}>
      <AppShellInner>{children}</AppShellInner>
    </Suspense>
  );
}
