"use client";

/**
 * 리더 화면 상단의 메타데이터, 커스텀 카테고리 선택, 완독 토글, Markdown 내보내기,
 * 서재 담기/담김 상태, 외부 원문 링크를 렌더링하는 헤더 컴포넌트.
 */

import Link from "next/link";
import type {
  ArticleSummary,
  CategoryItem,
  LibraryEntrySummary,
  ReadingStatus,
} from "@/lib/api/types";

interface ArticleReaderHeaderProps {
  article: ArticleSummary;
  libraryEntry: LibraryEntrySummary | null;
  categories: CategoryItem[];
  selectedCategoryId: string | null;
  readingStatus: ReadingStatus;
  savingToLibrary: boolean;
  updatingState: boolean;
  exporting: boolean;
  onAddToLibrary: () => void;
  onAssignCategory: (categoryId: string | null) => void;
  onToggleReadingStatus: () => void;
  onExportMarkdown: () => void;
}

export function ArticleReaderHeader({
  article,
  libraryEntry,
  categories,
  selectedCategoryId,
  readingStatus,
  savingToLibrary,
  updatingState,
  exporting,
  onAddToLibrary,
  onAssignCategory,
  onToggleReadingStatus,
  onExportMarkdown,
}: ArticleReaderHeaderProps) {
  const isCompleted = readingStatus === "COMPLETED";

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

      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
        <label htmlFor="reader-category-select" className="sr-only">
          내 카테고리
        </label>
        <select
          id="reader-category-select"
          value={selectedCategoryId ?? ""}
          disabled={updatingState}
          onChange={(event) => {
            const value = event.target.value;
            onAssignCategory(value === "" ? null : value);
          }}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:border-zinc-500 focus:outline-none disabled:opacity-50"
        >
          <option value="">카테고리 미지정</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          disabled={updatingState}
          onClick={onToggleReadingStatus}
          className={`rounded-lg border px-2.5 py-1.5 font-medium transition-colors disabled:opacity-50 ${
            isCompleted
              ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:border-zinc-400 hover:text-[var(--ink-primary)]"
          }`}
        >
          {isCompleted ? "완독됨 ✓" : "완독 표시"}
        </button>

        <button
          type="button"
          disabled={exporting}
          onClick={onExportMarkdown}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[var(--ink-secondary)] hover:border-zinc-400 hover:text-[var(--ink-primary)] disabled:opacity-50"
        >
          {exporting ? "생성 중..." : "MD 내보내기"}
        </button>
      </div>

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
