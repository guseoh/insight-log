"use client";

/**
 * 서재 목록·통합 검색 화면의 글당 1카드 컴포넌트.
 * 리더/링크 구분 배지, 원문 순서 일치 발췌({@code matches[]}), 그리고 링크 카드의
 * 본문 다시 가져오기({@code promote}) 승격 액션을 제공한다.
 */

import Link from "next/link";
import { useState } from "react";
import { ApiError, promoteLibraryEntry } from "@/lib/api/client";
import type { LibraryEntryItem, LibrarySearchItem } from "@/lib/api/types";
import { formatKstDateTime } from "@/lib/format/date";

interface LibraryCardProps {
  item: LibrarySearchItem;
  onPromoted?: (updated: LibraryEntryItem) => void;
}

export function LibraryCard({ item, onPromoted }: LibraryCardProps) {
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
        err instanceof ApiError
          ? err.message
          : "본문을 다시 가져오지 못했습니다. 잠시 후 다시 시도해 주세요.",
      );
    } finally {
      setPromoting(false);
    }
  };

  return (
    <article className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 font-medium ${
              isReader ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-700"
            }`}
          >
            {isReader ? "리더" : "링크"}
          </span>
          {item.categoryName && item.categoryColorHex ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-primary)]">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: item.categoryColorHex }}
              />
              {item.categoryName}
            </span>
          ) : item.defaultCategoryName ? (
            <span>{item.defaultCategoryName}</span>
          ) : null}
          {isReader ? <span>· 표시 {item.highlightCount}개</span> : null}
          {item.matchedInTitle ? (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-900">
              제목 일치
            </span>
          ) : null}
        </div>
        <time dateTime={item.lastActivityAt}>{formatKstDateTime(item.lastActivityAt)}</time>
      </div>

      {isReader && targetArticleId ? (
        <Link
          href={`/articles/${targetArticleId}`}
          className="block break-words text-base font-semibold leading-snug text-[var(--ink-primary)] hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700"
        >
          {item.title}
        </Link>
      ) : item.sourceUrl ? (
        <a
          href={item.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block break-words text-base font-semibold leading-snug text-[var(--ink-primary)] hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700"
        >
          {item.title} ↗
        </a>
      ) : (
        <p className="break-words text-base font-semibold leading-snug text-[var(--ink-primary)]">{item.title}</p>
      )}

      {!isReader && item.sourceUrl ? (
        <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="min-w-0 break-all text-[var(--ink-muted)]">{item.sourceUrl}</span>
            <button
              type="button"
              disabled={promoting}
              onClick={() => void handlePromote()}
              className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-1.5 font-medium text-[var(--ink-primary)] hover:border-zinc-400 disabled:opacity-50"
            >
              {promoting ? "가져오는 중..." : "본문 다시 가져오기"}
            </button>
          </div>
          {promoteError ? (
            <p role="alert" className="text-xs text-red-700">
              {promoteError}
            </p>
          ) : null}
        </div>
      ) : null}

      {isReader && targetArticleId && item.matches.length > 0 ? (
        <ul className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
          {item.matches.map((match) => (
            <li key={match.highlightId}>
              <Link
                href={`/articles/${targetArticleId}?highlightId=${encodeURIComponent(match.highlightId)}&quote=${encodeURIComponent(match.selectedText)}`}
                className="block space-y-1 rounded-xl bg-[var(--bg-paper)] p-3 transition-colors hover:bg-amber-50/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700"
              >
                <p className="text-sm leading-relaxed text-[var(--ink-primary)]">
                  <span className="rounded bg-[var(--mark-yellow)] px-1 py-0.5">
                    “{match.selectedText}”
                  </span>
                </p>
                {match.inlineMemo ? (
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {match.inlineMemo}
                  </p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
