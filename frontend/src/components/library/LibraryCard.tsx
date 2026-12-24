"use client";

/**
 * 서재 목록·통합 검색 화면의 글당 1카드 컴포넌트.
 * 리더/링크 구분 배지와 원문 순서로 정렬된 일치 하이라이트 발췌({@code matches[]})를 표시한다.
 */

import Link from "next/link";
import type { LibrarySearchItem } from "@/lib/api/types";

function formatKstDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

interface LibraryCardProps {
  item: LibrarySearchItem;
}

export function LibraryCard({ item }: LibraryCardProps) {
  const isReader = item.entryKind === "READER" && item.articleId !== null;
  const targetArticleId = item.articleId;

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
          {item.defaultCategoryName ? <span>{item.defaultCategoryName}</span> : null}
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
          className="block text-base font-semibold leading-snug text-[var(--ink-primary)] hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700"
        >
          {item.title}
        </Link>
      ) : item.sourceUrl ? (
        <a
          href={item.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block text-base font-semibold leading-snug text-[var(--ink-primary)] hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700"
        >
          {item.title} ↗
        </a>
      ) : (
        <p className="text-base font-semibold leading-snug text-[var(--ink-primary)]">{item.title}</p>
      )}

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
