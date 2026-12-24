"use client";

/**
 * 서재 목록과 통합 검색을 제공하는 클라이언트 뷰 컴포넌트({@code /library}).
 * {@code ALL}/{@code READER}/{@code LINK} 필터, Keyset 커서 기반 더 보기, 빈 상태·오류 재시도를 지원한다.
 */

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError, fetchLibraryEntries } from "@/lib/api/client";
import type { LibraryEntryItem, LibraryEntryKindFilter, LibrarySearchItem } from "@/lib/api/types";
import { LibraryCard } from "./LibraryCard";
import { UrlImportForm } from "./UrlImportForm";

const KIND_TABS: Array<{ value: LibraryEntryKindFilter; label: string }> = [
  { value: "ALL", label: "전체" },
  { value: "READER", label: "리더" },
  { value: "LINK", label: "링크" },
];

export function LibraryView() {
  const [kind, setKind] = useState<LibraryEntryKindFilter>("ALL");
  const [inputQuery, setInputQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");

  const [items, setItems] = useState<LibrarySearchItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasNext, setHasNext] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const runSearch = useCallback(
    async (targetKind: LibraryEntryKindFilter, targetQuery: string) => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetchLibraryEntries({
          kind: targetKind,
          q: targetQuery,
          size: 20,
        });
        setItems(response.items);
        setNextCursor(response.nextCursor);
        setHasNext(response.hasNext);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err
            : new ApiError(0, {
                code: "UNKNOWN_ERROR",
                message: "서재 목록을 불러오지 못했습니다.",
                details: {},
                retryable: true,
              }),
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    fetchLibraryEntries({ kind, q: submittedQuery, size: 20 })
      .then((response) => {
        if (!cancelled) {
          setItems(response.items);
          setNextCursor(response.nextCursor);
          setHasNext(response.hasNext);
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
                  message: "서재 목록을 불러오지 못했습니다.",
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
  }, [kind, submittedQuery]);

  const handleKindChange = (nextKind: LibraryEntryKindFilter) => {
    if (nextKind === kind) return;
    setLoading(true);
    setError(null);
    setKind(nextKind);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = inputQuery.trim();
    if (trimmed === submittedQuery) {
      void runSearch(kind, trimmed);
      return;
    }
    setLoading(true);
    setError(null);
    setSubmittedQuery(trimmed);
  };

  const handleClearQuery = () => {
    setInputQuery("");
    if (submittedQuery !== "") {
      setLoading(true);
      setError(null);
      setSubmittedQuery("");
    }
  };

  const handleLoadMore = async () => {
    if (!hasNext || !nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const response = await fetchLibraryEntries({
        kind,
        q: submittedQuery,
        cursor: nextCursor,
        size: 20,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.entryId));
        const appended = response.items.filter((item) => !seen.has(item.entryId));
        return [...prev, ...appended];
      });
      setNextCursor(response.nextCursor);
      setHasNext(response.hasNext);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err
          : new ApiError(0, {
              code: "UNKNOWN_ERROR",
              message: "다음 페이지를 불러오지 못했습니다.",
              details: {},
              retryable: true,
            }),
      );
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">내 서재</h1>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          글 제목, 형광펜 표시 문장, 내 주석을 검색해 원문의 정확한 구절로 바로 돌아갑니다.
        </p>
      </header>

      <UrlImportForm onSuccess={() => void runSearch(kind, submittedQuery)} />

      <form onSubmit={handleSubmit} role="search" className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <label htmlFor="library-search-input" className="sr-only">
            제목, 표시 문장, 주석 검색
          </label>
          <input
            id="library-search-input"
            type="search"
            value={inputQuery}
            onChange={(event) => setInputQuery(event.target.value)}
            placeholder="제목, 표시 문장, 내 주석 검색..."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-2.5 text-sm text-[var(--ink-primary)] focus:border-zinc-500 focus:outline-none"
          />
        </div>
        <div className="flex shrink-0 gap-2">
          {inputQuery.length > 0 || submittedQuery.length > 0 ? (
            <button
              type="button"
              onClick={handleClearQuery}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2.5 text-sm text-[var(--ink-secondary)] hover:bg-zinc-50"
            >
              초기화
            </button>
          ) : null}
          <button
            type="submit"
            className="rounded-xl bg-[var(--accent-ink)] px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
          >
            검색
          </button>
        </div>
      </form>

      <div role="tablist" aria-label="서재 항목 필터" className="flex flex-wrap gap-2">
        {KIND_TABS.map((tab) => {
          const active = kind === tab.value;
          return (
            <button
              key={tab.value}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => handleKindChange(tab.value)}
              className={`rounded-full px-3.5 py-1.5 text-sm transition-colors ${
                active
                  ? "bg-zinc-900 font-medium text-white"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error ? (
        <section
          role="alert"
          className="space-y-3 rounded-2xl border border-red-200 bg-red-50/70 p-5 text-sm text-red-900"
        >
          <p>{error.message}</p>
          <button
            type="button"
            onClick={() => void runSearch(kind, submittedQuery)}
            className="rounded-lg bg-red-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-red-800"
          >
            다시 시도
          </button>
        </section>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          <div className="h-28 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]" />
          <div className="h-28 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]" />
        </div>
      ) : items.length === 0 ? (
        <section className="space-y-3 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)] p-8 text-center">
          <p className="text-sm text-[var(--ink-secondary)]">
            {submittedQuery
              ? `“${submittedQuery}”에 일치하는 서재 항목이 없습니다.`
              : "아직 서재에 담긴 항목이 없습니다."}
          </p>
          {!submittedQuery ? (
            <Link
              href="/"
              className="inline-flex rounded-xl bg-[var(--accent-ink)] px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
            >
              홈 칼럼 읽으러 가기
            </Link>
          ) : null}
        </section>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <LibraryCard
              key={item.entryId}
              item={item}
              onPromoted={(updated: LibraryEntryItem) => {
                setItems((prev) =>
                  prev.map((current) =>
                    current.entryId === updated.entryId
                      ? { ...updated, matchedInTitle: current.matchedInTitle, matches: current.matches }
                      : current,
                  ),
                );
              }}
            />
          ))}

          {hasNext ? (
            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void handleLoadMore()}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-2.5 text-sm font-medium text-[var(--ink-primary)] hover:border-zinc-400 disabled:opacity-50"
              >
                {loadingMore ? "불러오는 중..." : "더 보기"}
              </button>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}
