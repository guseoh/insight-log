"use client";

/**
 * 데스크톱 전용 웹 애플리케이션 셸 컴포넌트.
 * 일반 워크스페이스(`/`, `/library`, `/notes`, `/calendar`)에서는 228px 고정 좌측 사이드바를 제공하고,
 * 리더 화면(`/articles/[articleId]`)에서는 3단 읽기 워크벤치에 최대 폭을 확보하기 위해 58px 아이콘 레일로 자동 축소한다.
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
  { href: "/calendar", label: "캘린더", icon: CalendarIcon, match: (p: string) => p.startsWith("/calendar") },
] as const;

const THEME_OPTIONS: ReadonlyArray<{ value: ThemePreference; label: string; icon: typeof SunIcon }> = [
  { value: "light", label: "라이트", icon: SunIcon },
  { value: "dark", label: "다크", icon: MoonIcon },
  { value: "system", label: "시스템", icon: MonitorIcon },
];

function AppShellInner({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isReader = pathname.startsWith("/articles/");
  const { preference, setPreference, toggleTheme, resolvedTheme } = useTheme();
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
    <div className="flex min-h-screen w-full bg-[var(--bg-app)]">
      <aside
        aria-label="주 내비게이션"
        className={`sticky top-0 z-30 flex h-screen shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] transition-[width] duration-200 ${
          isReader ? "w-[60px] items-center px-2 py-4" : "w-[228px] px-3 py-4"
        }`}
      >
        <Link
          href="/"
          title="Insight Log"
          className={`flex items-center gap-2.5 rounded-xl px-1.5 py-1 text-[var(--ink-primary)] transition-opacity hover:opacity-85 ${
            isReader ? "justify-center" : ""
          }`}
        >
          <BrandLogoIcon className="h-7 w-7 shrink-0" />
          {!isReader ? (
            <span className="text-[15px] font-bold tracking-tight">Insight Log</span>
          ) : null}
        </Link>

        <div className={`mt-5 ${isReader ? "w-full" : ""}`}>
          <button
            type="button"
            title="빠른 검색 (Ctrl+K)"
            onClick={() => setPaletteOpen(true)}
            className={`flex w-full items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-muted)] shadow-[var(--shadow-sm)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] ${
              isReader ? "justify-center p-2" : "justify-between px-3 py-2 text-xs"
            }`}
          >
            <span className="flex items-center gap-2">
              <SearchIcon className="h-3.5 w-3.5 shrink-0" />
              {!isReader ? <span>빠른 검색</span> : null}
            </span>
            {!isReader ? (
              <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium">
                Ctrl K
              </kbd>
            ) : null}
          </button>
        </div>

        <nav className="mt-5 flex flex-1 flex-col gap-1">
          {!isReader ? (
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Workspace
            </p>
          ) : null}
          {NAV_ITEMS.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                aria-current={active ? "page" : undefined}
                className={`flex items-center rounded-xl transition-colors ${
                  isReader ? "justify-center p-2.5" : "gap-2.5 px-3 py-2 text-sm"
                } ${
                  active
                    ? "bg-[var(--bg-surface)] font-semibold text-[var(--ink-primary)] shadow-[var(--shadow-sm)] ring-1 ring-[var(--border-subtle)]"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!isReader ? <span>{item.label}</span> : null}
              </Link>
            );
          })}

          <div className="my-3 border-t border-[var(--border-subtle)]" />

          <button
            type="button"
            title="URL 가져오기"
            onClick={() => setUrlModalOpen(true)}
            className={`flex items-center rounded-xl text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] ${
              isReader ? "justify-center p-2.5" : "gap-2.5 px-3 py-2 text-sm"
            }`}
          >
            <LinkIcon className="h-4 w-4 shrink-0" />
            {!isReader ? <span>URL 가져오기</span> : null}
          </button>
        </nav>

        <div className="mt-auto border-t border-[var(--border-subtle)] pt-3">
          {isReader ? (
            <button
              type="button"
              title={resolvedTheme === "dark" ? "라이트 모드" : "다크 모드"}
              onClick={toggleTheme}
              className="flex w-full items-center justify-center rounded-xl p-2.5 text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
            >
              {resolvedTheme === "dark" ? (
                <SunIcon className="h-4 w-4" />
              ) : (
                <MoonIcon className="h-4 w-4" />
              )}
            </button>
          ) : (
            <div
              role="radiogroup"
              aria-label="테마 선택"
              className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-1"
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
                    onClick={() => setPreference(option.value)}
                    className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition-colors ${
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
          )}
        </div>
      </aside>

      <div className="min-w-0 flex-1">{children}</div>

      <CommandPaletteModal open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <UrlImportModal open={urlModalOpen} onClose={() => setUrlModalOpen(false)} />
    </div>
  );
}

function AppShellFallback({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen w-full bg-[var(--bg-app)]">
      <aside className="sticky top-0 h-screen w-[228px] shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]" />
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
