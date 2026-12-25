"use client";

/**
 * 데스크톱 마스터-디테일 분할 패널 기반 통합 노트 워크스페이스(`/notes`) 컴포넌트.
 * 좌측 노트 목록·필터·검색과 우측 Markdown 작성/미리보기/분할 에디터를 제공한다.
 */

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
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
import { formatKstDate } from "@/lib/format/date";
import { SimpleMarkdown } from "@/components/markdown/SimpleMarkdown";
import { ExternalLinkIcon, PlusIcon, SearchIcon, TrashIcon } from "@/components/layout/Icons";

const TYPE_TABS: Array<{ value: NoteType | "ALL"; label: string }> = [
  { value: "ALL", label: "전체" },
  { value: "ARTICLE_SUMMARY", label: "요약" },
  { value: "DIRECT_MEMO", label: "메모" },
];

type EditorMode = "write" | "preview" | "split";

export function NotesView() {
  const [typeFilter, setTypeFilter] = useState<NoteType | "ALL">("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const [selectedId, setSelectedId] = useState<string | "NEW" | null>(null);
  const [editorMode, setEditorMode] = useState<EditorMode>("split");

  const [draftTitle, setDraftTitle] = useState("");
  const [draftContent, setDraftContent] = useState("");
  const [draftCategoryId, setDraftCategoryId] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const hydrateDraft = useCallback((note: NoteItem) => {
    setSelectedId(note.id);
    setDraftTitle(note.title);
    setDraftContent(note.contentMd);
    setDraftCategoryId(note.categoryId ?? "");
    setStatusMsg(null);
    setConfirmDelete(false);
  }, []);

  const startNewMemo = useCallback(() => {
    setSelectedId("NEW");
    setDraftTitle("");
    setDraftContent("");
    setDraftCategoryId("");
    setStatusMsg(null);
    setConfirmDelete(false);
    setEditorMode("write");
  }, []);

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
    fetchNotes({
      type: typeFilter === "ALL" ? null : typeFilter,
      categoryId: categoryFilter,
    })
      .then((list) => {
        if (!cancelled) {
          setNotes(list);
          setError(null);
          if (list.length > 0) {
            setSelectedId((prev) => {
              if (prev === "NEW") return prev;
              if (prev && list.some((n) => n.id === prev)) return prev;
              hydrateDraft(list[0]);
              return list[0].id;
            });
          } else {
            setSelectedId((prev) => (prev === "NEW" ? prev : null));
          }
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(toApiError(err, "노트 목록을 불러오지 못했습니다."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [categoryFilter, hydrateDraft, typeFilter]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) || n.contentMd.toLowerCase().includes(q),
    );
  }, [notes, searchQuery]);

  const activeNote =
    selectedId && selectedId !== "NEW"
      ? notes.find((n) => n.id === selectedId) ?? null
      : null;

  const handleSave = async () => {
    const title = draftTitle.trim();
    const contentMd = draftContent.trim();
    if (!title || !contentMd) {
      setStatusMsg({ kind: "err", text: "제목과 본문을 입력하세요." });
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    try {
      if (selectedId === "NEW") {
        const created = await createDirectMemo({
          title,
          contentMd,
          categoryId: draftCategoryId === "" ? null : draftCategoryId,
        });
        setNotes((prev) => [created, ...prev]);
        hydrateDraft(created);
        setStatusMsg({ kind: "ok", text: "생성됨" });
      } else if (activeNote) {
        const updated = await updateNote(activeNote.id, {
          title,
          contentMd,
          categoryId: draftCategoryId === "" ? null : draftCategoryId,
        });
        setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
        setStatusMsg({ kind: "ok", text: "저장됨" });
      }
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: err instanceof ApiError ? err.message : "저장 실패",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!activeNote) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      await deleteNote(activeNote.id);
      const remaining = notes.filter((n) => n.id !== activeNote.id);
      setNotes(remaining);
      setConfirmDelete(false);
      if (remaining.length > 0) {
        hydrateDraft(remaining[0]);
      } else {
        setSelectedId(null);
        setDraftTitle("");
        setDraftContent("");
      }
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: err instanceof ApiError ? err.message : "삭제 실패",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-56px)] overflow-hidden">
      {/* 좌측 노트 목록 패널 */}
      <aside className="flex w-[340px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]/60">
        <div className="space-y-3 border-b border-[var(--border-subtle)] p-4">
          <div className="flex items-center justify-between">
            <h1 className="text-base font-bold text-[var(--ink-primary)]">노트</h1>
            <button
              type="button"
              onClick={startNewMemo}
              className="flex items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent-primary-hover)]"
            >
              <PlusIcon className="h-3.5 w-3.5" />새 메모
            </button>
          </div>

          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="노트 검색"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] py-1.5 pl-8 pr-2.5 text-xs focus:border-[var(--accent-brand)] focus:outline-none"
            />
          </div>

          <div className="flex gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-0.5 text-[11px]">
            {TYPE_TABS.map((tab) => {
              const active = typeFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => {
                    if (tab.value === typeFilter) return;
                    setLoading(true);
                    setTypeFilter(tab.value);
                  }}
                  className={`flex-1 rounded-md py-1 font-medium transition-colors ${
                    active
                      ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[var(--shadow-sm)]"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {categories.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => {
                  if (categoryFilter === null) return;
                  setLoading(true);
                  setCategoryFilter(null);
                }}
                className={`rounded-full px-2 py-0.5 text-[10.5px] ${
                  categoryFilter === null
                    ? "bg-[var(--accent-primary)] text-[var(--ink-inverse)]"
                    : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                }`}
              >
                전체
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    if (categoryFilter === cat.id) return;
                    setLoading(true);
                    setCategoryFilter(cat.id);
                  }}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] ${
                    categoryFilter === cat.id
                      ? "bg-[var(--accent-primary)] text-[var(--ink-inverse)]"
                      : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: cat.colorHex }} />
                  {cat.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {error ? (
            <p className="p-3 text-xs text-rose-500">{error.message}</p>
          ) : loading ? (
            <div className="space-y-2 p-2">
              <div className="h-20 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
              <div className="h-20 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
            </div>
          ) : filteredNotes.length === 0 ? (
            <p className="py-12 text-center text-xs text-[var(--ink-muted)]">노트 없음</p>
          ) : (
            <ul className="space-y-1">
              {filteredNotes.map((note) => {
                const active = selectedId === note.id;
                return (
                  <li key={note.id}>
                    <button
                      type="button"
                      onClick={() => hydrateDraft(note)}
                      className={`w-full rounded-xl p-3 text-left transition-colors ${
                        active
                          ? "bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] ring-1 ring-[var(--border-strong)]"
                          : "hover:bg-[var(--bg-subtle)]/70"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--ink-muted)]">
                        <span className="font-semibold">
                          {note.noteType === "ARTICLE_SUMMARY" ? "요약" : "메모"}
                          {note.categoryName ? ` · ${note.categoryName}` : ""}
                        </span>
                        <span>{formatKstDate(note.updatedAt)}</span>
                      </div>
                      <p className="mt-1 truncate text-[13px] font-semibold text-[var(--ink-primary)]">
                        {note.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11.5px] text-[var(--ink-muted)]">
                        {note.contentMd.replace(/[#>*`]/g, "")}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* 우측 Markdown 에디터 / 미리보기 패널 */}
      <main className="flex min-w-0 flex-1 flex-col bg-[var(--bg-app)]">
        {selectedId === null ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-[var(--ink-muted)]">
            <p>선택된 노트가 없습니다</p>
            <button
              type="button"
              onClick={startNewMemo}
              className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--ink-inverse)]"
            >
              새 메모 작성
            </button>
          </div>
        ) : (
          <>
            <header className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-app)] px-6 py-3">
              <div className="flex items-center gap-2">
                <div className="flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-[11px]">
                  {(["write", "split", "preview"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setEditorMode(m)}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        editorMode === m
                          ? "bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
                          : "text-[var(--ink-muted)]"
                      }`}
                    >
                      {m === "write" ? "작성" : m === "split" ? "분할" : "미리보기"}
                    </button>
                  ))}
                </div>

                <select
                  value={draftCategoryId}
                  onChange={(e) => setDraftCategoryId(e.target.value)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none"
                >
                  <option value="">카테고리 미지정</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>

                {activeNote?.noteType === "ARTICLE_SUMMARY" && activeNote.articleId ? (
                  <Link
                    href={`/articles/${activeNote.articleId}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  >
                    <span>원문</span>
                    <ExternalLinkIcon className="h-3 w-3" />
                  </Link>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                {statusMsg ? (
                  <span
                    role="status"
                    className={`text-xs ${statusMsg.kind === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500"}`}
                  >
                    {statusMsg.text}
                  </span>
                ) : null}
                {activeNote && !confirmDelete ? (
                  <button
                    type="button"
                    aria-label="노트 삭제"
                    onClick={() => setConfirmDelete(true)}
                    className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                ) : null}
                {confirmDelete ? (
                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-1"
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDelete()}
                      className="rounded-lg bg-rose-600 px-2.5 py-1 font-medium text-white"
                    >
                      삭제 확인
                    </button>
                  </div>
                ) : null}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="rounded-xl bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                >
                  {saving ? "저장 중..." : "저장"}
                </button>
              </div>
            </header>

            <div className="px-8 pt-6">
              <input
                type="text"
                maxLength={200}
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="제목"
                className="w-full bg-transparent text-2xl font-bold tracking-tight text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
            </div>

            <div
              className={`mt-4 grid min-h-0 flex-1 gap-6 px-8 pb-8 ${
                editorMode === "split" ? "grid-cols-2" : "grid-cols-1"
              }`}
            >
              {editorMode !== "preview" ? (
                <textarea
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  placeholder={"## 메모\n\n- Markdown 문법 지원"}
                  className="h-full w-full resize-none rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 font-mono text-[13.5px] leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-brand)] focus:outline-none"
                />
              ) : null}
              {editorMode !== "write" ? (
                <div className="h-full overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
                  {draftContent.trim() ? (
                    <SimpleMarkdown content={draftContent} />
                  ) : (
                    <p className="text-xs text-[var(--ink-muted)]">미리보기 없음</p>
                  )}
                </div>
              ) : null}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
