"use client";

/**
 * 홈 화면 클라이언트 뷰 컴포넌트.
 * 대표 큐레이션 칼럼({@code featuredArticle}), 이어 읽기({@code resumeEntry}),
 * 최근 표시({@code recentHighlights})를 조회·렌더링하며 오류 재시도를 지원한다.
 */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { UrlImportForm } from "@/components/library/UrlImportForm";
import { ApiError, fetchHome } from "@/lib/api/client";
import type { HomeResponse } from "@/lib/api/types";

function formatRelativeKstDate(isoString: string): string {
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

export function HomeView() {
  const [data, setData] = useState<HomeResponse | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);

  const handleRetry = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchHome();
      setData(response);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err
          : new ApiError(0, {
              code: "UNKNOWN_ERROR",
              message: "홈 화면을 불러오지 못했습니다.",
              details: {},
              retryable: true,
            }),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchHome()
      .then((response) => {
        if (!cancelled) {
          setData(response);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err
              : new ApiError(0, {
                  code: "UNKNOWN_ERROR",
                  message: "홈 화면을 불러오지 못했습니다.",
                  details: {},
                  retryable: true,
                }),
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <div className="h-44 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]" />
        <div className="h-28 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]" />
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <section
          role="alert"
          className="space-y-4 rounded-2xl border border-red-200 bg-red-50/70 p-6"
        >
          <h1 className="text-lg font-semibold text-red-900">홈 데이터를 불러오지 못했습니다</h1>
          <p className="text-sm leading-relaxed text-red-800">{error.message}</p>
          <button
            type="button"
            onClick={() => void handleRetry()}
            className="rounded-lg bg-red-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-900"
          >
            다시 시도
          </button>
        </section>
      </main>
    );
  }

  const featured = data?.featuredArticle ?? null;
  const resume = data?.resumeEntry ?? null;
  const recentHighlights = data?.recentHighlights ?? [];

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
          호기심을 따라 읽고, 내 표현으로 남기세요
        </h1>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          사전 분류 없이 바로 글을 읽고, 남기고 싶은 문장만 형광펜과 짧은 주석으로 기록합니다.
        </p>
      </section>

      {featured ? (
        <section
          aria-labelledby="featured-heading"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-xs sm:p-6"
        >
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
            <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-medium text-zinc-700">
              {featured.defaultCategoryName}
            </span>
            <span>약 {featured.estimatedReadMinutes}분 읽기</span>
            {featured.relatedResourceCount > 0 ? (
              <span>· 관련 자료 {featured.relatedResourceCount}건</span>
            ) : null}
          </div>
          <h2 id="featured-heading" className="text-xl font-semibold leading-snug text-[var(--ink-primary)]">
            {featured.title}
          </h2>
          {featured.subtitle ? (
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">{featured.subtitle}</p>
          ) : null}
          <div className="mt-5">
            <Link
              href={`/articles/${featured.id}`}
              className="inline-flex items-center rounded-xl bg-[var(--accent-ink)] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-800"
            >
              바로 읽기
            </Link>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-sm text-[var(--ink-secondary)]">
          아직 발행된 대표 칼럼이 없습니다.
        </section>
      )}

      <UrlImportForm title="관심 URL로 바로 읽기" />

      {resume ? (
        <section aria-labelledby="resume-heading" className="space-y-3">
          <h2 id="resume-heading" className="text-base font-semibold text-[var(--ink-primary)]">
            이어 읽기
          </h2>
          <Link
            href={`/articles/${resume.articleId}`}
            className="block rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 transition-colors hover:border-zinc-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
              <span>{resume.defaultCategoryName ?? "미분류"} · 표시 {resume.highlightCount}개</span>
              <time dateTime={resume.lastActivityAt}>{formatRelativeKstDate(resume.lastActivityAt)}</time>
            </div>
            <p className="mt-2 text-base font-medium text-[var(--ink-primary)]">{resume.title}</p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              {resume.lastBlockId ? "마지막 읽던 문단에서 바로 이어집니다." : "글의 처음부터 이어 읽습니다."}
            </p>
          </Link>
        </section>
      ) : null}

      <section aria-labelledby="recent-highlights-heading" className="space-y-3">
        <h2 id="recent-highlights-heading" className="text-base font-semibold text-[var(--ink-primary)]">
          최근 표시한 문장
        </h2>
        {recentHighlights.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 text-sm text-[var(--ink-secondary)]">
            아직 표시한 문장이 없습니다. 위 칼럼에서 마음에 남는 문장을 선택해 형광펜을 칠해 보세요.
          </p>
        ) : (
          <ul className="space-y-3">
            {recentHighlights.map((item) => (
              <li key={item.highlightId}>
                <Link
                  href={`/articles/${item.articleId}?highlightId=${encodeURIComponent(item.highlightId)}`}
                  className="block rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition-colors hover:border-zinc-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700 sm:p-5"
                >
                  <blockquote className="inline rounded bg-[var(--mark-yellow)] px-1 py-0.5 text-sm leading-relaxed text-[var(--ink-primary)]">
                    “{item.selectedText}”
                  </blockquote>
                  {item.inlineMemo ? (
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">{item.inlineMemo}</p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                    <span className="truncate">{item.articleTitle}</span>
                    <time dateTime={item.createdAt}>{formatRelativeKstDate(item.createdAt)}</time>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
