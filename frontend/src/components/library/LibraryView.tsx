"use client";

/**
 * 서재 목록과 통합 검색을 제공하는 클라이언트 뷰 컴포넌트({@code /library}).
 * {@code ALL}/{@code READER}/{@code LINK} 필터, Keyset 커서 기반 더 보기, 빈 상태·오류 재시도를 지원한다.
 */

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ApiError,
  fetchCategories,
  fetchLibraryEntries,
  toApiError,
} from "@/lib/api/client";
import type {
  CategoryItem,
  LibraryEntryItem,
  LibraryEntryKindFilter,
  LibrarySearchItem,
} from "@/lib/api/types";
import { CategoryManagerPanel } from "./CategoryManagerPanel";
import { LibraryCard } from "./LibraryCard";
import { UrlImportForm } from "./UrlImportForm";

const KIND_TABS: Array<{ value: LibraryEntryKindFilter; label: string }> = [
  { value: "ALL", label: "전체" },
  { value: "READER", label: "리더" },
  { value: "LINK", label: "링크" },
];

export function LibraryView() {
  const [kind, setKind] = useState<LibraryEntryKindFilter>("ALL");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [inputQuery, setInputQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");

  const [items, setItems] = useState<LibrarySearchItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasNext, setHasNext] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const runSearch = useCallback(
    async (
      targetKind: LibraryEntryKindFilter,
      targetCategoryId: string | null,
      targetQuery: string,
    ) => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetchLibraryEntries({
          kind: targetKind,
          categoryId: targetCategoryId,
          q: targetQuery,
          size: 20,
        });
        setItems(response.items);
        setNextCursor(response.nextCursor);
        setHasNext(response.hasNext);
      } catch (err) {
        setError(toApiError(err, "서재 목록을 불러오지 못했습니다."));
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    fetchCategories()
      .then((list) => {
        if (!cancelled) {
          setCategories(list);
        }
      })
      .catch(() => {
        // 카테고리 조회 실패 시 필터 없이 서재 목록만 표시한다.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchLibraryEntries({ kind, categoryId: selectedCategoryId, q: submittedQuery, size: 20 })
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
          setError(toApiError(err, "서재 목록을 불러오지 못했습니다."));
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
  }, [kind, selectedCategoryId, submittedQuery]);

  const handleKindChange = (nextKind: LibraryEntryKindFilter) => {
    if (nextKind === kind) return;
    setLoading(true);
    setError(null);
    setKind(nextKind);
  };

  const handleCategoryChange = (nextCategoryId: string | null) => {
    if (nextCategoryId === selectedCategoryId) return;
    setLoading(true);
    setError(null);
    setSelectedCategoryId(nextCategoryId);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = inputQuery.trim();
    if (trimmed === submittedQuery) {
      void runSearch(kind, selectedCategoryId, trimmed);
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
        categoryId: selectedCategoryId,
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
      setError(toApiError(err, "다음 페이지를 불러오지 못했습니다."));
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

      <UrlImportForm onSuccess={() => void runSearch(kind, selectedCategoryId, submittedQuery)} />

      <CategoryManagerPanel
        categories={categories}
        onChanged={(next, deletedId) => {
          setCategories(next);
          if (deletedId && selectedCategoryId === deletedId) {
            setSelectedCategoryId(null);
          } else if (deletedId) {
            void runSearch(kind, selectedCategoryId, submittedQuery);
          }
        }}
      />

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

      {categories.length > 0 ? (
        <div role="group" aria-label="카테고리 필터" className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => handleCategoryChange(null)}
            className={`rounded-full px-3 py-1 text-xs transition-colors ${
              selectedCategoryId === null
                ? "bg-zinc-800 font-medium text-white"
                : "border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            모든 카테고리
          </button>
          {categories.map((category) => {
            const active = selectedCategoryId === category.id;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => handleCategoryChange(category.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs transition-colors ${
                  active
                    ? "bg-zinc-800 font-medium text-white"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: category.colorHex }}
                />
                {category.name}
              </button>
            );
          })}
        </div>
      ) : null}

      {error ? (
        <section
          role="alert"
          className="space-y-3 rounded-2xl border border-red-200 bg-red-50/70 p-5 text-sm text-red-900"
        >
          <p>{error.message}</p>
          <button
            type="button"
            onClick={() => void runSearch(kind, selectedCategoryId, submittedQuery)}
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
                      ? {
                          ...updated,
                          categoryId: current.categoryId,
                          categoryName: current.categoryName,
                          categoryColorHex: current.categoryColorHex,
                          matchedInTitle: current.matchedInTitle,
                          matches: current.matches,
                        }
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
