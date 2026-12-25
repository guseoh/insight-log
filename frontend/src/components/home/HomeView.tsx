"use client";

/**
 * 데스크톱 지식 워크스페이스 커맨드 데스크(`/`) 뷰 컴포넌트.
 * 블로그형 카드 피드 대신 구조화된 아티클 아카이브 테이블, 이어 읽기 바,
 * 하이라이트 다시 보기(Revisit) 위젯, 최근 주석 스트림을 제공한다.
 */

import { fetchPassages, type Passage } from "@/lib/api/client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ApiError,
  fetchHome,
  fetchNotes,
  fetchPublishedArticles,
  toApiError,
} from "@/lib/api/client";
import type { HomeResponse, NoteItem, PublishedArticleSummary } from "@/lib/api/types";
import { getCategoryStyle } from "@/lib/editorial/categoryMeta";
import { formatKstDate } from "@/lib/format/date";

export function HomeView() {
  const [home, setHome] = useState<HomeResponse | null>(null);
  const [catalog, setCatalog] = useState<PublishedArticleSummary[]>([]);
  const [recentNotes, setRecentNotes] = useState<NoteItem[] | null>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [past, setPast] = useState<Passage[]>([]);
  useEffect(() => {
    let live = true;
    fetchPassages(true).then(rows => {
      if (!live || !rows.length) return;
      const offset = Math.floor(Date.now() / 86400000) % rows.length;
      setPast([...rows.slice(offset), ...rows.slice(0, offset)]);
    }).catch(() => { /* 최근 표시로 대체 */ });
    return () => { live = false; };
  }, []);
  const [revisitIndex, setRevisitIndex] = useState(0);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [homeData, articleList, noteList] = await Promise.all([
        fetchHome(),
        fetchPublishedArticles(),
        fetchNotes({}).catch(() => null),
      ]);
      setHome(homeData);
      setCatalog(articleList);
      setRecentNotes(noteList);
    } catch (err) {
      setError(toApiError(err, "워크스페이스 데이터를 불러오지 못했습니다."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchHome(),
      fetchPublishedArticles(),
      fetchNotes({}).catch(() => null),
    ])
      .then(([homeData, articleList, noteList]) => {
        if (!cancelled) {
          setHome(homeData);
          setCatalog(articleList);
          setRecentNotes(noteList);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(toApiError(err, "워크스페이스 데이터를 불러오지 못했습니다."));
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
      <main className="mx-auto max-w-[1360px] space-y-6 px-6 py-7">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="h-20 animate-pulse rounded-xl bg-[var(--bg-surface)]" />
          <div className="h-20 animate-pulse rounded-xl bg-[var(--bg-surface)]" />
          <div className="h-20 animate-pulse rounded-xl bg-[var(--bg-surface)]" />
          <div className="h-20 animate-pulse rounded-xl bg-[var(--bg-surface)]" />
        </div>
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-8 h-96 animate-pulse rounded-xl bg-[var(--bg-surface)]" />
          <div className="col-span-4 h-96 animate-pulse rounded-xl bg-[var(--bg-surface)]" />
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-[560px] px-6 py-20">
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

  const resume = home?.resumeEntry ?? null;
  const recentHighlights = past.length ? past : home?.recentHighlights ?? [];
  const activeRevisit =
    recentHighlights.length > 0
      ? recentHighlights[revisitIndex % recentHighlights.length]
      : null;

  return (
    <main className="mx-auto max-w-[1360px] space-y-6 px-6 py-7">
      {/* 상단 상태 메트릭 스트립 */}


      {/* 메인 2단 워크스페이스 */}
      <section className="grid grid-cols-12 gap-6">
        {/* 좌측 8컬럼: 이어 읽기 바 + 구조화된 아티클 아카이브 테이블 */}
        <div className="col-span-12 space-y-5 lg:col-span-8">
          {resume ? (
            <Link
              href={`/articles/${resume.articleId}`}
              className="group flex flex-col items-start sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 shadow-[var(--shadow-sm)] transition-all hover:border-[var(--border-strong)]"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 font-semibold text-[var(--accent-brand)]">
                    이어 읽기
                  </span>
                  <span>{resume.defaultCategoryName ?? "미분류"}</span>
                  <span>·</span>
                  <span>표시 {resume.highlightCount}개</span>
                  <span>·</span>
                  <time dateTime={resume.lastActivityAt}>
                    {formatKstDate(resume.lastActivityAt)}
                  </time>
                </div>
                <p className="mt-1.5 break-words text-lg sm:text-xl font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent-brand)]">
                  {resume.title}
                </p>
              </div>
              <span className="shrink-0 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-[var(--ink-inverse)] transition-colors group-hover:bg-[var(--accent-primary-hover)]">
                계속 읽기 →
              </span>
            </Link>
          ) : null}

          {/* 아티클 아카이브 리스트 테이블 */}
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold text-[var(--ink-primary)]">아티클 라이브러리</h1>
                <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--ink-muted)]">
                  {filteredCatalog.length}
                </span>
              </div>

              <div className="flex flex-wrap gap-1" role="tablist" aria-label="카테고리 필터">
                {categoryTabs.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedCategory(cat)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "bg-[var(--accent-primary)] text-[var(--ink-inverse)]"
                          : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      {cat === "ALL" ? "전체" : cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <ul className="divide-y divide-[var(--border-subtle)]">
              {filteredCatalog.map((article) => {
                const style = getCategoryStyle(article.defaultCategoryName);
                return (
                  <li key={article.id}>
                    <Link
                      href={`/articles/${article.id}`}
                      className="group flex items-center justify-between gap-5 px-5 py-4 transition-colors hover:bg-[var(--bg-subtle)]/55"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 text-[11px]">
                          <span
                            className="inline-flex items-center gap-1.5 font-semibold"
                            style={{ color: style.accentHex }}
                          >
                            <span
                              aria-hidden="true"
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: style.accentHex }}
                            />
                            {article.defaultCategoryName}
                          </span>
                          <span className="text-[var(--ink-muted)]">·</span>
                          <span className="tabular-nums text-[var(--ink-muted)]">
                            {article.estimatedReadMinutes}분
                          </span>
                          <span className="text-[var(--ink-muted)]">·</span>
                          <span className="tabular-nums text-[var(--ink-muted)]">
                            자료 {article.relatedResourceCount}
                          </span>
                        </div>
                        <p className="line-clamp-2 text-[14.5px] font-semibold text-[var(--ink-primary)] transition-colors group-hover:text-[var(--accent-brand)]">
                          {article.title}
                        </p>
                        {article.subtitle ? (
                          <p className="truncate text-xs text-[var(--ink-muted)]">
                            {article.subtitle}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 items-center gap-4 text-xs text-[var(--ink-muted)]">
                        <span className="hidden sm:inline tabular-nums">{article.publishDate ?? ""}</span>
                        <span className="font-medium text-[var(--ink-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--ink-primary)]">
                          →
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* 우측 4컬럼: 다시 보기(Revisit) 위젯 + 최근 노트/하이라이트 */}
        <aside className="col-span-12 space-y-5 lg:col-span-4">
          {/* 다시 보기 위젯 */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                <Link href="/passages">다시 만난 문장 →</Link>
              </h2>
              {recentHighlights.length > 1 ? (
                <div className="flex items-center gap-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setRevisitIndex(
                        (prev) => (prev - 1 + recentHighlights.length) % recentHighlights.length,
                      )
                    }
                    className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRevisitIndex((prev) => (prev + 1) % recentHighlights.length)
                    }
                    className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    →
                  </button>
                </div>
              ) : null}
            </div>

            {activeRevisit ? (
              <div className="space-y-3">
                <blockquote className="rounded-lg border-l-2 border-[var(--mark-yellow-line)] bg-[var(--bg-subtle)]/70 p-3.5 text-[13px] leading-relaxed text-[var(--ink-primary)]">
                  “{activeRevisit.selectedText}”
                </blockquote>
                {activeRevisit.inlineMemo ? (
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {activeRevisit.inlineMemo}
                  </p>
                ) : null}
                <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-[11px]">
                  <span className="truncate pr-2 text-[var(--ink-muted)]">
                    {activeRevisit.articleTitle}
                  </span>
                  <Link
                    href={`/articles/${activeRevisit.articleId}?highlightId=${encodeURIComponent(activeRevisit.highlightId)}`}
                    className="shrink-0 font-semibold text-[var(--accent-brand)] hover:underline"
                  >
                    원문 →
                  </Link>
                </div>
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-[var(--ink-muted)]">저장된 표시 없음</p>
            )}
          </section>

          {/* 최근 노트 */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                최근 노트
              </h2>
              <Link href="/notes" className="text-[11px] text-[var(--accent-brand)] hover:underline">
                전체 →
              </Link>
            </div>

            {recentNotes === null ? <p role="alert">노트를 불러오지 못했습니다. <button onClick={() => window.location.reload()}>다시 시도</button></p> : recentNotes.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--ink-muted)]">작성된 노트 없음</p>
            ) : (
              <ul className="space-y-2.5">
                {recentNotes.slice(0, 4).map((note) => (
                  <li key={note.id}>
                    <Link
                      href={
                        note.noteType === "ARTICLE_SUMMARY" && note.articleId
                          ? `/articles/${note.articleId}`
                          : `/notes?noteId=${encodeURIComponent(note.id)}`
                      }
                      className="block rounded-lg border border-transparent bg-[var(--bg-subtle)]/65 p-3 transition-colors hover:border-[var(--border-strong)]"
                    >
                      <div className="flex items-center justify-between text-[10.5px] text-[var(--ink-muted)]">
                        <span>{note.noteType === "ARTICLE_SUMMARY" ? "아티클 요약" : "직접 메모"}</span>
                        <span>{formatKstDate(note.updatedAt)}</span>
                      </div>
                      <p className="mt-1 truncate text-[13px] font-semibold text-[var(--ink-primary)]">
                        {note.title}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </section>
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 shadow-[var(--shadow-sm)]">
          <p className="text-[11px] font-medium text-[var(--ink-muted)]">아티클</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--ink-primary)]">
            {catalog.length}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 shadow-[var(--shadow-sm)]">
          <p className="text-[11px] font-medium text-[var(--ink-muted)]">최근 표시 (최대 5개)</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--ink-primary)]">
            {home?.recentHighlights.length ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 shadow-[var(--shadow-sm)]">
          <p className="text-[11px] font-medium text-[var(--ink-muted)]">통합 노트</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--ink-primary)]">
            {recentNotes?.length ?? "—"}
          </p>
        </div>
        <Link
          href="/calendar"
          className="group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 shadow-[var(--shadow-sm)] transition-colors hover:border-[var(--border-strong)]"
        >
          <p className="text-[11px] font-medium text-[var(--ink-muted)]">학습 캘린더</p>
          <p className="mt-1 text-sm font-semibold text-[var(--accent-brand)] group-hover:underline">
            월간 기록 보기 →
          </p>
        </Link>
      </section>
    </main>
  );
}
