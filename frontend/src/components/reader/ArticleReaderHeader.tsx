"use client";

/**
 * 리더 화면 상단의 메타데이터, 서재 담기/담김 상태, 외부 원문 링크를 렌더링하는 헤더 컴포넌트.
 */

import Link from "next/link";
import type { ArticleSummary, LibraryEntrySummary } from "@/lib/api/types";

interface ArticleReaderHeaderProps {
  article: ArticleSummary;
  libraryEntry: LibraryEntrySummary | null;
  savingToLibrary: boolean;
  onAddToLibrary: () => void;
}

export function ArticleReaderHeader({
  article,
  libraryEntry,
  savingToLibrary,
  onAddToLibrary,
}: ArticleReaderHeaderProps) {
  return (
    <header className="space-y-3 border-b border-[var(--border-subtle)] pb-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-medium text-zinc-700">
            {article.defaultCategoryName}
          </span>
          <span>약 {article.estimatedReadMinutes}분 읽기</span>
          {article.publishDate ? <span>· {article.publishDate}</span> : null}
        </div>
        {libraryEntry ? (
          <Link
            href="/library"
            className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1 font-medium text-[var(--ink-secondary)] hover:border-zinc-400 hover:text-[var(--ink-primary)]"
          >
            서재에 담김
          </Link>
        ) : (
          <button
            type="button"
            disabled={savingToLibrary}
            onClick={onAddToLibrary}
            className="rounded-full border border-zinc-800 bg-[var(--accent-ink)] px-3 py-1 font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {savingToLibrary ? "담는 중..." : "서재에 담기"}
          </button>
        )}
      </div>
      <h1 className="text-2xl font-bold leading-snug tracking-tight text-[var(--ink-primary)] sm:text-3xl">
        {article.title}
      </h1>
      {article.subtitle ? (
        <p className="text-base leading-relaxed text-[var(--ink-secondary)]">{article.subtitle}</p>
      ) : null}
      {libraryEntry?.sourceUrl ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)]">
          {libraryEntry.sourceAuthor ? <span>{libraryEntry.sourceAuthor}</span> : null}
          {libraryEntry.sourcePublishedAt ? <span>{libraryEntry.sourcePublishedAt}</span> : null}
          <a
            href={libraryEntry.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-zinc-300 underline-offset-4 hover:text-[var(--ink-primary)] hover:decoration-zinc-700"
          >
            원문 보기 ↗
          </a>
        </div>
      ) : null}
      <p className="pt-1 text-xs text-[var(--ink-muted)]">
        문단 안에서 텍스트를 드래그하거나 문단 오른쪽의 “키보드로 구절 선택”으로 형광펜과 주석을 남길 수 있습니다.
      </p>
    </header>
  );
}
