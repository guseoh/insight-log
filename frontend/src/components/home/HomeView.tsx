"use client";

/**
 * 데스크톱 에디토리얼 매거진 대시보드(`/`) 뷰 컴포넌트.
 * 대표 아티클 히어로, 이어 읽기, 최근 하이라이트 스트림, 전체 발행 큐레이션 아티클 카탈로그를 2단·3단 그리드로 제공한다.
 */

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, fetchHome, fetchPublishedArticles, toApiError } from "@/lib/api/client";
import type { HomeResponse, PublishedArticleSummary } from "@/lib/api/types";
import { getCategoryStyle } from "@/lib/editorial/categoryMeta";
import { formatKstDate } from "@/lib/format/date";

export function HomeView() {
  const [home, setHome] = useState<HomeResponse | null>(null);
  const [catalog, setCatalog] = useState<PublishedArticleSummary[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [homeData, articleList] = await Promise.all([
        fetchHome(),
        fetchPublishedArticles(),
      ]);
      setHome(homeData);
      setCatalog(articleList);
    } catch (err) {
      setError(toApiError(err, "홈 데이터를 불러오지 못했습니다."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchHome(), fetchPublishedArticles()])
      .then(([homeData, articleList]) => {
        if (!cancelled) {
          setHome(homeData);
          setCatalog(articleList);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(toApiError(err, "홈 데이터를 불러오지 못했습니다."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const categoryTabs = useMemo(() => {
    const names = Array.from(new Set(catalog.map((a) => a.defaultCategoryName)));
    return ["ALL", ...names];
  }, [catalog]);

  const filteredCatalog = useMemo(() => {
    if (selectedCategory === "ALL") return catalog;
    return catalog.filter((a) => a.defaultCategoryName === selectedCategory);
  }, [catalog, selectedCategory]);

  if (loading) {
    return (
      <main className="mx-auto max-w-[1280px] space-y-6 px-8 py-8">
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-8 h-64 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
          <div className="col-span-4 h-64 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
        </div>
        <div className="grid grid-cols-3 gap-5">
          <div className="h-44 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
          <div className="h-44 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
          <div className="h-44 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-[600px] px-8 py-20">
        <section
          role="alert"
          className="space-y-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6"
        >
          <h1 className="text-base font-semibold text-[var(--ink-primary)]">데이터를 불러오지 못했습니다</h1>
          <p className="text-sm text-[var(--ink-secondary)]">{error.message}</p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-[var(--ink-inverse)]"
          >
            다시 시도
          </button>
        </section>
      </main>
    );
  }

  const featured = home?.featuredArticle ?? null;
  const featuredStyle = getCategoryStyle(featured?.defaultCategoryName);
  const resume = home?.resumeEntry ?? null;
  const recentHighlights = home?.recentHighlights ?? [];

  return (
    <main className="mx-auto max-w-[1280px] space-y-10 px-8 py-8">
      {/* 상단 바 */}
      <header className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
        <h1 className="text-xl font-bold tracking-tight text-[var(--ink-primary)]">홈</h1>
        <div className="flex items-center gap-3 text-xs text-[var(--ink-muted)]">
          <span>발행 아티클 <strong className="text-[var(--ink-primary)]">{catalog.length}</strong>편</span>
          <span>·</span>
          <span>최근 표시 <strong className="text-[var(--ink-primary)]">{recentHighlights.length}</strong>건</span>
        </div>
      </header>

      {/* 히어로 + 이어 읽기 / 최근 표시 2단 벤토 */}
      <section className="grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-8">
          {featured ? (
            <Link
              href={`/articles/${featured.id}`}
              className="group relative flex h-full min-h-[290px] flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-[var(--shadow-sm)] transition-all hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-md)]"
            >
              {/* 장식용 기하학 패턴 */}
              <svg
                aria-hidden="true"
                viewBox="0 0 280 280"
                className="pointer-events-none absolute -right-12 -top-12 h-72 w-72 opacity-20 transition-transform duration-500 group-hover:scale-105"
              >
                <circle cx="160" cy="120" r="95" fill="none" stroke={featuredStyle.accentHex} strokeWidth="1.5" />
                <circle cx="160" cy="120" r="65" fill="none" stroke={featuredStyle.accentHex} strokeWidth="1.2" strokeDasharray="4 6" />
                <circle cx="160" cy="120" r="35" fill={featuredStyle.accentHex} opacity="0.25" />
              </svg>

              <div className="relative space-y-4">
                <div className="flex items-center gap-2.5 text-xs">
                  <span
                    className="rounded-full px-2.5 py-0.5 font-semibold tracking-wider"
                    style={{ color: featuredStyle.accentHex, backgroundColor: featuredStyle.softBg }}
                  >
                    FEATURED · {featured.defaultCategoryName}
                  </span>
                  <span className="text-[var(--ink-muted)]">약 {featured.estimatedReadMinutes}분</span>
                  {featured.relatedResourceCount > 0 ? (
                    <span className="text-[var(--ink-muted)]">· 참고 자료 {featured.relatedResourceCount}</span>
                  ) : null}
                </div>

                <h2 className="max-w-[600px] text-[28px] font-bold leading-[1.3] tracking-[-0.02em] text-[var(--ink-primary)] group-hover:text-[var(--accent-brand)] transition-colors">
                  {featured.title}
                </h2>
                {featured.subtitle ? (
                  <p className="max-w-[560px] text-[15px] leading-relaxed text-[var(--ink-secondary)]">
                    {featured.subtitle}
                  </p>
                ) : null}
              </div>

              <div className="relative mt-8 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-medium text-[var(--ink-inverse)] transition-colors group-hover:bg-[var(--accent-primary-hover)]">
                  바로 읽기 →
                </span>
                {featured.publishDate ? (
                  <span className="text-xs text-[var(--ink-muted)]">{featured.publishDate}</span>
                ) : null}
              </div>
            </Link>
          ) : null}
        </div>

        {/* 우측 사이드 카드: 이어 읽기 + 최근 표시 */}
        <div className="col-span-12 flex flex-col gap-5 lg:col-span-4">
          {resume ? (
            <Link
              href={`/articles/${resume.articleId}`}
              className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)] transition-all hover:border-[var(--border-strong)]"
            >
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                <span>이어 읽기</span>
                <time dateTime={resume.lastActivityAt}>{formatKstDate(resume.lastActivityAt)}</time>
              </div>
              <p className="mt-2.5 line-clamp-2 text-[15px] font-semibold leading-snug text-[var(--ink-primary)] group-hover:text-[var(--accent-brand)] transition-colors">
                {resume.title}
              </p>
              <div className="mt-3 flex items-center justify-between text-xs text-[var(--ink-muted)]">
                <span>{resume.defaultCategoryName ?? "미분류"} · 표시 {resume.highlightCount}개</span>
                <span className="font-medium text-[var(--ink-primary)]">계속 →</span>
              </div>
            </Link>
          ) : null}

          <div className="flex-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                최근 하이라이트
              </h2>
              <Link href="/library" className="text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]">
                서재 →
              </Link>
            </div>
            {recentHighlights.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--ink-muted)]">아직 없음</p>
            ) : (
              <ul className="space-y-3">
                {recentHighlights.slice(0, 3).map((item) => (
                  <li key={item.highlightId}>
                    <Link
                      href={`/articles/${item.articleId}?highlightId=${encodeURIComponent(item.highlightId)}`}
                      className="block rounded-xl border border-transparent bg-[var(--bg-subtle)]/70 p-3 transition-colors hover:border-[var(--border-strong)]"
                    >
                      <p className="line-clamp-2 border-l-2 border-[var(--mark-yellow-line)] pl-2.5 text-[12.5px] leading-relaxed text-[var(--ink-primary)]">
                        {item.selectedText}
                      </p>
                      <p className="mt-1.5 truncate pl-2.5 text-[11px] text-[var(--ink-muted)]">
                        {item.articleTitle}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* 전체 발행 아티클 카탈로그 */}
      <section className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-bold text-[var(--ink-primary)]">발행된 아티클</h2>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="카테고리 필터">
            {categoryTabs.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--accent-primary)] text-[var(--ink-inverse)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {cat === "ALL" ? "전체" : cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredCatalog.map((article) => {
            const style = getCategoryStyle(article.defaultCategoryName);
            return (
              <Link
                key={article.id}
                href={`/articles/${article.id}`}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] transition-all hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-md)]"
              >
                <div className="h-1.5 w-full" style={{ backgroundColor: style.accentHex }} />
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className="font-bold tracking-wider"
                        style={{ color: style.accentHex }}
                      >
                        {style.english} · {article.defaultCategoryName}
                      </span>
                      <span className="text-[var(--ink-muted)]">{article.estimatedReadMinutes}분</span>
                    </div>
                    <h3 className="text-[16px] font-bold leading-snug text-[var(--ink-primary)] transition-colors group-hover:text-[var(--accent-brand)]">
                      {article.title}
                    </h3>
                    {article.subtitle ? (
                      <p className="line-clamp-2 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                        {article.subtitle}
                      </p>
                    ) : null}
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--ink-muted)]">
                    <span>참고 자료 {article.relatedResourceCount}건</span>
                    <span>{article.publishDate ?? ""}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
}
