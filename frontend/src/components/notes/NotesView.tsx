"use client";

/**
 * 통합 노트({@code ARTICLE_SUMMARY} / {@code DIRECT_MEMO}) 목록·필터·직접 메모 작성·수정·삭제를 제공하는 뷰 컴포넌트.
 */

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ApiError,
  createDirectMemo,
  deleteNote,
  fetchCategories,
  fetchNotes,
  toApiError,
  updateNote,
} from "@/lib/api/client";
import type { CategoryItem, NoteItem, NoteType } from "@/lib/api/types";
import { formatKstDateTime } from "@/lib/format/date";

const TYPE_TABS: Array<{ value: NoteType | "ALL"; label: string }> = [
  { value: "ALL", label: "전체" },
  { value: "ARTICLE_SUMMARY", label: "아티클 요약" },
  { value: "DIRECT_MEMO", label: "직접 메모" },
];

export function NotesView() {
  const [typeFilter, setTypeFilter] = useState<NoteType | "ALL">("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newCategoryId, setNewCategoryId] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadNotes = useCallback(
    async (targetType: NoteType | "ALL", targetCategory: string | null) => {
      setLoading(true);
      setError(null);
      try {
        const list = await fetchNotes({
          type: targetType === "ALL" ? null : targetType,
          categoryId: targetCategory,
        });
        setNotes(list);
      } catch (err) {
        setError(toApiError(err, "노트 목록을 불러오지 못했습니다."));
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
      .catch(() => {
        // 카테고리 조회 실패 시 필터 없이 노트 목록만 표시한다.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchNotes({
      type: typeFilter === "ALL" ? null : typeFilter,
      categoryId: categoryFilter,
    })
      .then((list) => {
        if (!cancelled) {
          setNotes(list);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(toApiError(err, "노트 목록을 불러오지 못했습니다."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [categoryFilter, typeFilter]);

  const handleCreateMemo = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = newTitle.trim();
    const contentMd = newContent.trim();
    if (!title || !contentMd) {
      setCreateError("제목과 본문을 모두 입력해 주세요.");
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      await createDirectMemo({
        title,
        contentMd,
        categoryId: newCategoryId === "" ? null : newCategoryId,
      });
      setNewTitle("");
      setNewContent("");
      setNewCategoryId("");
      await loadNotes(typeFilter, categoryFilter);
    } catch (err) {
      setCreateError(
        err instanceof ApiError
          ? err.message
          : "메모를 저장하지 못했습니다. 작성 중인 내용은 유지됩니다.",
      );
    } finally {
      setCreating(false);
    }
  };

  const beginEdit = (note: NoteItem) => {
    setEditingId(note.id);
    setEditTitle(note.title);
    setEditContent(note.contentMd);
    setEditCategoryId(note.categoryId ?? "");
    setEditError(null);
    setConfirmDeleteId(null);
  };

  const handleSaveEdit = async (noteId: string) => {
    const title = editTitle.trim();
    const contentMd = editContent.trim();
    if (!title || !contentMd) {
      setEditError("제목과 본문을 모두 입력해 주세요.");
      return;
    }
    setEditBusy(true);
    setEditError(null);
    try {
      const updated = await updateNote(noteId, {
        title,
        contentMd,
        categoryId: editCategoryId === "" ? null : editCategoryId,
      });
      setNotes((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setEditingId(null);
    } catch (err) {
      setEditError(
        err instanceof ApiError
          ? err.message
          : "노트를 수정하지 못했습니다. 입력 내용은 유지됩니다.",
      );
    } finally {
      setEditBusy(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    setEditBusy(true);
    setEditError(null);
    try {
      await deleteNote(noteId);
      setNotes((prev) => prev.filter((item) => item.id !== noteId));
      setConfirmDeleteId(null);
      if (editingId === noteId) {
        setEditingId(null);
      }
    } catch (err) {
      setEditError(
        err instanceof ApiError ? err.message : "노트를 삭제하지 못했습니다.",
      );
    } finally {
      setEditBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">통합 노트</h1>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          아티클 요약과 독립 독서 메모를 한곳에서 모아 보고 정리합니다.
        </p>
      </header>

      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">새 직접 메모</h2>
        <form onSubmit={(event) => void handleCreateMemo(event)} className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="new-memo-title" className="sr-only">
              메모 제목
            </label>
            <input
              id="new-memo-title"
              type="text"
              maxLength={200}
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder="메모 제목"
              className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-zinc-500 focus:outline-none"
            />
            <label htmlFor="new-memo-category" className="sr-only">
              카테고리 선택
            </label>
            <select
              id="new-memo-category"
              value={newCategoryId}
              onChange={(event) => setNewCategoryId(event.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-zinc-500 focus:outline-none"
            >
              <option value="">카테고리 미지정</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <label htmlFor="new-memo-content" className="sr-only">
            메모 본문
          </label>
          <textarea
            id="new-memo-content"
            rows={3}
            value={newContent}
            onChange={(event) => setNewContent(event.target.value)}
            placeholder="떠오른 생각이나 독서 질문을 Markdown으로 자유롭게 기록해 보세요."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-paper)] p-3 text-sm leading-relaxed text-[var(--ink-primary)] focus:border-zinc-500 focus:outline-none"
          />
          {createError ? (
            <p role="alert" className="text-xs text-red-700">
              {createError}
            </p>
          ) : null}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="rounded-xl bg-[var(--accent-ink)] px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              {creating ? "저장 중..." : "메모 저장"}
            </button>
          </div>
        </form>
      </section>

      <div className="space-y-3">
        <div role="tablist" aria-label="노트 유형 필터" className="flex flex-wrap gap-2">
          {TYPE_TABS.map((tab) => {
            const active = typeFilter === tab.value;
            return (
              <button
                key={tab.value}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => {
                  if (tab.value === typeFilter) return;
                  setLoading(true);
                  setTypeFilter(tab.value);
                }}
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
          <div role="group" aria-label="노트 카테고리 필터" className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (categoryFilter === null) return;
                setLoading(true);
                setCategoryFilter(null);
              }}
              className={`rounded-full px-3 py-1 text-xs transition-colors ${
                categoryFilter === null
                  ? "bg-zinc-800 font-medium text-white"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              모든 카테고리
            </button>
            {categories.map((category) => {
              const active = categoryFilter === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => {
                    if (categoryFilter === category.id) return;
                    setLoading(true);
                    setCategoryFilter(category.id);
                  }}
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
      </div>

      {error ? (
        <section
          role="alert"
          className="space-y-2 rounded-2xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-900"
        >
          <p>{error.message}</p>
          <button
            type="button"
            onClick={() => void loadNotes(typeFilter, categoryFilter)}
            className="rounded-lg bg-red-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800"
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
      ) : notes.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)] p-8 text-center text-sm text-[var(--ink-secondary)]">
          표시할 노트가 없습니다.
        </section>
      ) : (
        <div className="space-y-4">
          {notes.map((note) => {
            const isEditing = editingId === note.id;
            const isSummary = note.noteType === "ARTICLE_SUMMARY";

            return (
              <article
                key={note.id}
                className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-medium ${
                        isSummary ? "bg-indigo-50 text-indigo-800" : "bg-zinc-100 text-zinc-700"
                      }`}
                    >
                      {isSummary ? "아티클 요약" : "직접 메모"}
                    </span>
                    {note.categoryName && note.categoryColorHex ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-2 py-0.5 text-[11px] text-[var(--ink-primary)]">
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: note.categoryColorHex }}
                        />
                        {note.categoryName}
                      </span>
                    ) : null}
                  </div>
                  <time dateTime={note.updatedAt}>{formatKstDateTime(note.updatedAt)}</time>
                </div>

                {isEditing ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      maxLength={200}
                      value={editTitle}
                      onChange={(event) => setEditTitle(event.target.value)}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-zinc-500 focus:outline-none"
                    />
                    <select
                      value={editCategoryId}
                      onChange={(event) => setEditCategoryId(event.target.value)}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-zinc-500 focus:outline-none sm:w-auto"
                    >
                      <option value="">카테고리 미지정</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                    <textarea
                      rows={4}
                      value={editContent}
                      onChange={(event) => setEditContent(event.target.value)}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-paper)] p-3 text-sm leading-relaxed text-[var(--ink-primary)] focus:border-zinc-500 focus:outline-none"
                    />
                    {editError ? (
                      <p role="alert" className="text-xs text-red-700">
                        {editError}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        disabled={editBusy}
                        onClick={() => {
                          setEditingId(null);
                          setEditError(null);
                        }}
                        className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--ink-secondary)] hover:bg-zinc-50"
                      >
                        취소
                      </button>
                      <button
                        type="button"
                        disabled={editBusy}
                        onClick={() => void handleSaveEdit(note.id)}
                        className="rounded-lg bg-[var(--accent-ink)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
                      >
                        {editBusy ? "저장 중..." : "저장"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h3 className="break-words text-base font-semibold leading-snug text-[var(--ink-primary)]">
                      {note.title}
                    </h3>
                    {isSummary && note.articleId ? (
                      <Link
                        href={`/articles/${note.articleId}`}
                        className="inline-block text-xs text-[var(--ink-secondary)] underline decoration-zinc-300 underline-offset-4 hover:text-[var(--ink-primary)]"
                      >
                        원문 보기: {note.articleTitle ?? `아티클 #${note.articleId}`} →
                      </Link>
                    ) : null}
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--ink-secondary)]">
                      {note.contentMd}
                    </p>

                    {confirmDeleteId === note.id ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50/70 px-3 py-2 text-xs text-red-900">
                        <span>이 노트를 삭제할까요?</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={editBusy}
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-red-200 bg-white px-2.5 py-1 hover:bg-red-50"
                          >
                            취소
                          </button>
                          <button
                            type="button"
                            disabled={editBusy}
                            onClick={() => void handleDelete(note.id)}
                            className="rounded-lg bg-red-700 px-2.5 py-1 font-medium text-white hover:bg-red-800 disabled:opacity-50"
                          >
                            삭제 확인
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
                        <button
                          type="button"
                          onClick={() => beginEdit(note)}
                          className="rounded-lg border border-[var(--border-subtle)] px-3 py-1 text-xs text-[var(--ink-secondary)] hover:bg-zinc-50 hover:text-[var(--ink-primary)]"
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(note.id)}
                          className="rounded-lg border border-red-200 px-3 py-1 text-xs text-red-700 hover:bg-red-50"
                        >
                          삭제
                        </button>
                      </div>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
