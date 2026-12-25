"use client";

/**
 * 서재 목록·통합 검색 화면의 카드 컴포넌트.
 * 리더/링크 구분 배지, 커스텀 카테고리 배지, 원문 순서 일치 발췌({@code matches[]}),
 * 그리고 링크 카드의 본문 다시 가져오기({@code promote}) 승격 액션을 제공한다.
 */

import Link from "next/link";
import { useState } from "react";
import { ApiError, promoteLibraryEntry } from "@/lib/api/client";
import type { LibraryEntryItem, LibrarySearchItem } from "@/lib/api/types";
import { formatKstDate } from "@/lib/format/date";
import { ExternalLinkIcon } from "@/components/layout/Icons";

interface LibraryCardProps {
  favorite: boolean;
  toggleStar: () => void;
  progress?: import("@/lib/api/client").Progress;
  item: LibrarySearchItem;
  onPromoted?: (updated: LibraryEntryItem) => void;
}

export function LibraryCard({ item, onPromoted, progress, favorite, toggleStar }: LibraryCardProps) {
  const [promoting, setPromoting] = useState(false);
  const [promoteError, setPromoteError] = useState<string | null>(null);

  const isReader = item.entryKind === "READER" && item.articleId !== null;
  const targetArticleId = item.articleId;

  const handlePromote = async () => {
    setPromoting(true);
    setPromoteError(null);
    try {
      const updated = await promoteLibraryEntry(item.entryId);
      onPromoted?.(updated);
    } catch (err) {
      setPromoteError(
        err instanceof ApiError ? err.message : "본문을 다시 가져오지 못했습니다.",
      );
    } finally {
      setPromoting(false);
    }
  };

  return (
    <article className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:-translate-y-0.5 shadow-[var(--shadow-sm)] transition-colors hover:border-[var(--border-strong)]">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full px-2 py-0.5 font-semibold ${
                isReader
                  ? "bg-[var(--accent-primary)] text-[var(--ink-inverse)]"
                  : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
              }`}
            >
              {isReader ? "리더" : "링크"}
            </span>
            {item.categoryName && item.categoryColorHex ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-0.5 font-medium text-[var(--ink-primary)]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: item.categoryColorHex }}
                />
                {item.categoryName}
              </span>
            ) : item.defaultCategoryName ? (
              <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)]">
                {item.defaultCategoryName}
              </span>
            ) : null}
            {item.matchedInTitle ? (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                제목 일치
              </span>
            ) : null}
          </div>
          <button aria-label={item.title + " 즐겨찾기"} className="text-lg text-[var(--accent-brand)]" aria-pressed={favorite} onClick={toggleStar}>{favorite ? "★" : "☆"}</button>
          <time dateTime={item.lastActivityAt}>{formatKstDate(item.lastActivityAt)}</time>
        </div>

        {isReader && targetArticleId ? (
          <Link
            href={`/articles/${targetArticleId}`}
            className="block text-[15px] font-semibold leading-snug text-[var(--ink-primary)] transition-colors hover:text-[var(--accent-brand)]"
          >
            {item.title}
          </Link>
        ) : item.sourceUrl ? (
          <a
            href={item.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-start gap-1 text-[15px] font-semibold leading-snug text-[var(--ink-primary)] hover:text-[var(--accent-brand)]"
          >
            <span>{item.title}</span>
            <ExternalLinkIcon className="mt-1 h-3.5 w-3.5 shrink-0" />
          </a>
        ) : (
          <p className="text-[15px] font-semibold leading-snug text-[var(--ink-primary)]">{item.title}</p>
        )}

        {isReader && targetArticleId && item.matches.length > 0 ? (
          <ul className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            {item.matches.map((match) => (
              <li key={match.highlightId}>
                <Link
                  href={`/articles/${targetArticleId}?highlightId=${encodeURIComponent(match.highlightId)}&quote=${encodeURIComponent(match.selectedText)}`}
                  className="block space-y-1 rounded-xl bg-[var(--bg-subtle)] p-3 transition-colors hover:bg-[var(--bg-app)]"
                >
                  <p className="text-[12.5px] leading-relaxed text-[var(--ink-primary)]">
                    <span className="border-l-2 border-[var(--mark-yellow-line)] pl-2">
                      {match.selectedText}
                    </span>
                  </p>
                  {match.inlineMemo ? (
                    <p className="pl-2.5 text-[11.5px] text-[var(--ink-secondary)]">
                      {match.inlineMemo}
                    </p>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--ink-muted)]">
        {isReader ? (
          <span>하이라이트 {item.highlightCount}개</span>
        ) : (
          <span className="truncate pr-3">{item.sourceUrl}</span>
        )}
        {!isReader && item.sourceUrl ? (
          <button
            type="button"
            disabled={promoting}
            onClick={() => void handlePromote()}
            className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-1 font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
          >
            {promoting ? "추출 중..." : "본문 가져오기"}
          </button>
        ) : null}
      </div>
      {promoteError ? (
        <p role="alert" className="text-xs text-rose-500">
          {promoteError}
        </p>
      ) : null}
      {isReader && progress && (
        <div className="flex items-center gap-3 text-xs text-[var(--ink-secondary)]">
          <progress className="min-w-0 flex-1 accent-[var(--accent-brand)]" aria-label="읽기 진행률" value={progress.percent} max={100}/>
          {progress.status === "COMPLETED" ? "완독" : progress.status === "UNREAD" ? "읽기 전" : progress.percent + "% 읽음"}
        </div>
      )}
    </article>
  );
}
