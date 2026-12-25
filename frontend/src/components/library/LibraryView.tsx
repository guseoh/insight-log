"use client";

/**
 * 데스크톱 2단 서재 아카이브 워크스페이스(`/library`) 컴포넌트.
 * 좌측 필터·커스텀 카테고리 사이드바와 우측 검색·그리드/리스트 전환 영역으로 구성된다.
 */

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ApiError,
  createCategory,
  deleteCategory,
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
import { GridIcon, ListIcon, PlusIcon, SearchIcon } from "@/components/layout/Icons";
import { LibraryCard } from "./LibraryCard";
import { UrlImportForm } from "./UrlImportForm";

const KIND_TABS: Array<{ value: LibraryEntryKindFilter; label: string }> = [
  { value: "ALL", label: "전체" },
  { value: "READER", label: "리더" },
  { value: "LINK", label: "링크" },
];

const COLOR_PRESETS = ["#2563EB", "#059669", "#7C3AED", "#DC2626", "#D97706", "#0891B2"] as const;

export function LibraryView() {
  const [kind, setKind] = useState<LibraryEntryKindFilter>("ALL");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [inputQuery, setInputQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showUrlBar, setShowUrlBar] = useState(false);

  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState<string>(COLOR_PRESETS[0]);
  const [catBusy, setCatBusy] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);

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
        if (!cancelled) setCategories(list);
      })
      .catch(() => undefined);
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
        if (!cancelled) setError(toApiError(err, "서재 목록을 불러오지 못했습니다."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [kind, selectedCategoryId, submittedQuery]);

  const handleCreateCategory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    setCatBusy(true);
    setCatError(null);
    try {
      const created = await createCategory({
        name: trimmed,
        colorHex: newCatColor,
        sortOrder: categories.length + 1,
      });
      setCategories((prev) => [...prev, created]);
      setNewCatName("");
      setAddingCat(false);
    } catch (err) {
      setCatError(err instanceof ApiError ? err.message : "추가 실패");
    } finally {
      setCatBusy(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    setCatBusy(true);
    setCatError(null);
    try {
      await deleteCategory(id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
      if (selectedCategoryId === id) {
        setSelectedCategoryId(null);
      } else {
        void runSearch(kind, selectedCategoryId, submittedQuery);
      }
    } catch (err) {
      setCatError(err instanceof ApiError ? err.message : "삭제 실패");
    } finally {
      setCatBusy(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = inputQuery.trim();
    if (trimmed === submittedQuery) {
      void runSearch(kind, selectedCategoryId, trimmed);
      return;
    }
    setLoading(true);
    setSubmittedQuery(trimmed);
  };

  const handleLoadMore = async () => {
    if (!hasNext || !nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const response = await fetchLibraryEntries({
        kind,
        categoryId: selectedCategoryId,
        q: submittedQuery,
        cursor: nextCursor,
        size: 20,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((i) => i.entryId));
        return [...prev, ...response.items.filter((i) => !seen.has(i.entryId))];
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
    <div className="flex min-h-[calc(100vh-56px)]">
      {/* 좌측 필터 & 카테고리 패널 */}
      <aside className="sticky top-14 hidden h-[calc(100vh-56px)] w-[250px] shrink-0 flex-col gap-6 overflow-y-auto border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 p-5 lg:flex">
        <div className="space-y-1">
          <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--ink-muted)]">
            유형
          </p>
          {KIND_TABS.map((tab) => {
            const active = kind === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  if (tab.value === kind) return;
                  setLoading(true);
                  setKind(tab.value);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors ${
                  active
                    ? "bg-[var(--bg-subtle)] font-semibold text-[var(--ink-primary)]"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]/60"
                }`}
              >
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-2 border-t border-[var(--border-subtle)] pt-5">
          <div className="flex items-center justify-between px-2">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--ink-muted)]">
              카테고리 ({categories.length})
            </p>
            <button
              type="button"
              onClick={() => setAddingCat((v) => !v)}
              title="카테고리 추가"
              className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
            >
              <PlusIcon className="h-3.5 w-3.5" />
            </button>
          </div>

          {addingCat ? (
            <form onSubmit={(e) => void handleCreateCategory(e)} className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5">
              <input
                type="text"
                maxLength={50}
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="이름"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <div className="flex gap-1.5">
                  {COLOR_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setNewCatColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`h-4 w-4 rounded-full ${newCatColor === hex ? "ring-2 ring-[var(--ink-primary)] ring-offset-1 ring-offset-[var(--bg-app)]" : "opacity-75"}`}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={catBusy}
                  className="rounded-lg bg-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-inverse)]"
                >
                  추가
                </button>
              </div>
              {catError ? <p className="text-[11px] text-rose-500">{catError}</p> : null}
            </form>
          ) : null}

          <button
            type="button"
            onClick={() => {
              if (selectedCategoryId === null) return;
              setLoading(true);
              setSelectedCategoryId(null);
            }}
            className={`flex w-full items-center rounded-xl px-3 py-1.5 text-xs transition-colors ${
              selectedCategoryId === null
                ? "bg-[var(--bg-subtle)] font-semibold text-[var(--ink-primary)]"
                : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]/60"
            }`}
          >
            전체 카테고리
          </button>

          <ul className="space-y-0.5">
            {categories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <li key={cat.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedCategoryId === cat.id) return;
                      setLoading(true);
                      setSelectedCategoryId(cat.id);
                    }}
                    className={`flex flex-1 items-center gap-2 rounded-xl px-3 py-1.5 text-xs transition-colors ${
                      active
                        ? "bg-[var(--bg-subtle)] font-semibold text-[var(--ink-primary)]"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]/60"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.colorHex }}
                    />
                    <span className="truncate">{cat.name}</span>
                  </button>
                  <button
                    type="button"
                    disabled={catBusy}
                    aria-label={`${cat.name} 삭제`}
                    onClick={() => void handleDeleteCategory(cat.id)}
                    className="rounded px-1.5 py-1 text-xs text-[var(--ink-muted)] opacity-0 transition-opacity hover:text-rose-500 group-hover:opacity-100"
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>

      {/* 우측 서재 메인 영역 */}
      <main className="min-w-0 flex-1 space-y-6 px-8 py-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight text-[var(--ink-primary)]">내 서재</h1>
            <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-muted)]">
              {items.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <form onSubmit={handleSubmit} role="search" className="relative flex items-center">
              <SearchIcon className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--ink-muted)]" />
              <input
                type="search"
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                placeholder="제목 · 표시 문장 · 주석 검색"
                className="w-[260px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pl-9 pr-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-brand)] focus:outline-none"
              />
            </form>

            {submittedQuery ? (
              <button
                type="button"
                onClick={() => {
                  setInputQuery("");
                  setLoading(true);
                  setSubmittedQuery("");
                }}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink-secondary)]"
              >
                초기화
              </button>
            ) : null}

            <div className="flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
              <button
                type="button"
                aria-label="그리드 보기"
                onClick={() => setViewMode("grid")}
                className={`rounded-lg p-1.5 ${viewMode === "grid" ? "bg-[var(--bg-subtle)] text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"}`}
              >
                <GridIcon className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="리스트 보기"
                onClick={() => setViewMode("list")}
                className={`rounded-lg p-1.5 ${viewMode === "list" ? "bg-[var(--bg-subtle)] text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"}`}
              >
                <ListIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowUrlBar((v) => !v)}
              className="rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent-primary-hover)]"
            >
              + URL
            </button>
          </div>
        </header>

        {showUrlBar ? (
          <UrlImportForm
            onSuccess={() => {
              void runSearch(kind, selectedCategoryId, submittedQuery);
            }}
          />
        ) : null}

        {error ? (
          <section role="alert" className="space-y-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm">
            <p>{error.message}</p>
            <button
              type="button"
              onClick={() => void runSearch(kind, selectedCategoryId, submittedQuery)}
              className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-[var(--ink-inverse)]"
            >
              다시 시도
            </button>
          </section>
        ) : null}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="h-36 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
            <div className="h-36 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
          </div>
        ) : items.length === 0 ? (
          <section className="flex h-64 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <p className="text-sm text-[var(--ink-muted)]">
              {submittedQuery ? `“${submittedQuery}” 검색 결과 없음` : "저장된 항목 없음"}
            </p>
            {!submittedQuery ? (
              <Link
                href="/"
                className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--ink-inverse)]"
              >
                아티클 보기
              </Link>
            ) : null}
          </section>
        ) : (
          <div className="space-y-6">
            <div
              className={
                viewMode === "grid"
                  ? "grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-3"
                  : "flex flex-col gap-3"
              }
            >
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
            </div>

            {hasNext ? (
              <div className="text-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void handleLoadMore()}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
                >
                  {loadingMore ? "불러오는 중..." : "더 보기"}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
}
