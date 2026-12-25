"use client";

/**
 * 전역 {@code Ctrl+K} / {@code Cmd+K} 빠른 검색 및 명령 팔레트 모달 컴포넌트.
 * 발행 아티클 검색, 화면 이동, 테마 전환 액션을 키보드만으로 즉시 실행한다.
 */

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { fetchNotes, fetchLibraryEntries, fetchPublishedArticles } from "@/lib/api/client";
import type { LibrarySearchItem, PublishedArticleSummary } from "@/lib/api/types";
import { useTheme } from "@/components/theme/ThemeProvider";
import {
  CalendarIcon,
  HomeIcon,
  LibraryIcon,
  MoonIcon,
  NotesIcon,
  SearchIcon,
  SunIcon,
} from "./Icons";

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPaletteModal({ open, onClose }: CommandPaletteModalProps) {
  const router = useRouter();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [articles, setArticles] = useState<PublishedArticleSummary[]>([]);
  const [notes, setNotes] = useState<import("@/lib/api/types").NoteItem[]>([]);
  const [libraryHits, setLibraryHits] = useState<LibrarySearchItem[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    inputRef.current?.focus();
    fetchNotes({}).then(rows => { if (!cancelled) setNotes(rows); })
      .catch(() => { if (!cancelled) setNotes([]); });
    fetchPublishedArticles()
      .then((list) => {
        if (!cancelled) setArticles(list);
      })
      .catch(() => {
        // 팔레트 조회 실패는 조용히 무시
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetchLibraryEntries({ q: trimmed, size: 5 })
        .then((res) => {
          if (!cancelled) setLibraryHits(res.items);
        })
        .catch(() => {
          if (!cancelled) setLibraryHits([]);
        });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return articles;
    return articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.subtitle ?? "").toLowerCase().includes(q) ||
        a.defaultCategoryName.toLowerCase().includes(q),
    );
  }, [articles, query]);

  if (!open) return null;

  const navigate = (href: string) => {
    onClose();
    setQuery("");
    setLibraryHits([]);
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-[12vh] backdrop-blur-[2px]"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="빠른 검색 및 이동"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[600px] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-[var(--shadow-pop)]"
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
          <SearchIcon className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLibraryHits([]);
            }}
            placeholder="아티클, 하이라이트, 주석, 페이지 검색..."
            className="w-full bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {query.trim() && notes.filter(n => (n.title + " " + n.contentMd).toLowerCase().includes(query.trim().toLowerCase())).slice(0, 5).map(n =>
            <button key={n.id} className="block w-full truncate rounded-lg p-2 text-left text-sm hover:bg-[var(--bg-subtle)]"
              onClick={() => navigate("/notes?noteId=" + n.id)}>노트 · {n.title}</button>
          )}
          {filteredArticles.length > 0 ? (
            <div>
              <p className="px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)]">아티클</p>
              <ul className="space-y-0.5">
                {filteredArticles.map((article) => (
                  <li key={article.id}>
                    <button
                      type="button"
                      onClick={() => navigate(`/articles/${article.id}`)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-sm text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                    >
                      <span className="truncate font-medium">{article.title}</span>
                      <span className="shrink-0 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--ink-muted)]">
                        {article.defaultCategoryName}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {libraryHits.length > 0 ? (
            <div>
              <p className="px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)]">
                서재 · 하이라이트 일치
              </p>
              <ul className="space-y-0.5">
                {libraryHits.map((hit) => (
                  <li key={hit.entryId}>
                    <button
                      type="button"
                      onClick={() =>
                        hit.articleId
                          ? navigate(
                              hit.matches[0]
                                ? `/articles/${hit.articleId}?highlightId=${encodeURIComponent(hit.matches[0].highlightId)}`
                                : `/articles/${hit.articleId}`,
                            )
                          : navigate("/library")
                      }
                      className="flex w-full flex-col gap-0.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)]"
                    >
                      <span className="truncate text-sm font-medium text-[var(--ink-primary)]">
                        {hit.title}
                      </span>
                      {hit.matches[0] ? (
                        <span className="truncate text-xs text-[var(--ink-muted)]">
                          “{hit.matches[0].selectedText}”
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div>
            <p className="px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)]">빠른 이동</p>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => navigate("/")}
                className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              >
                <HomeIcon className="h-4 w-4" /> 홈
              </button>
              <button
                type="button"
                onClick={() => navigate("/library")}
                className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              >
                <LibraryIcon className="h-4 w-4" /> 서재
              </button>
              <button
                type="button"
                onClick={() => navigate("/notes")}
                className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              >
                <NotesIcon className="h-4 w-4" /> 노트
              </button>
              <button
                type="button"
                onClick={() => navigate("/calendar")}
                className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              >
                <CalendarIcon className="h-4 w-4" /> 캘린더
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleTheme();
                  onClose();
                }}
                className="col-span-2 flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              >
                {resolvedTheme === "dark" ? (
                  <>
                    <SunIcon className="h-4 w-4" /> 라이트 모드로 전환
                  </>
                ) : (
                  <>
                    <MoonIcon className="h-4 w-4" /> 다크 모드로 전환
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
