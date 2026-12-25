"use client";

/**
 * 데스크톱 마스터-디테일 분할 패널 기반 통합 노트 워크스페이스(`/notes`) 컴포넌트.
 * 좌측 노트 목록·필터·검색과 우측 Markdown 작성/미리보기/분할 에디터를 제공한다.
 */

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { NoteConnections, keepVersion } from "./NoteConnections";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ApiError,
  createDirectMemo,
  deleteNote,
  fetchCategories,
  fetchNote,
  fetchNotes,
  toApiError,
  updateNote,
} from "@/lib/api/client";
import type { CategoryItem, NoteItem, NoteType } from "@/lib/api/types";
import { formatKstDate } from "@/lib/format/date";
import { SimpleMarkdown } from "@/components/markdown/SimpleMarkdown";
import { LiveMarkdownEditor } from "@/components/markdown/LiveMarkdownEditor";
import { ExternalLinkIcon, PlusIcon, SearchIcon, TrashIcon } from "@/components/layout/Icons";

const TYPE_TABS: Array<{ value: NoteType | "ALL"; label: string }> = [
  { value: "ALL", label: "전체" },
  { value: "ARTICLE_SUMMARY", label: "요약" },
  { value: "DIRECT_MEMO", label: "메모" },
];

type EditorMode = "live" | "split" | "raw";

export function NotesView() {
  const noteId = useSearchParams().get("noteId");
  return <NoteEditor key={noteId ?? "all"} noteId={noteId} />;
}

/** 검색에서 선택한 노트마다 독립적으로 목록과 초안을 초기화한다. */
function NoteEditor({ noteId }: { noteId: string | null }) {
  const [typeFilter, setTypeFilter] = useState<NoteType | "ALL">("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const [selectedId, setSelectedId] = useState<string | "NEW" | null>(null);
  const [editorMode, setEditorMode] = useState<EditorMode>("live");

  const [draftTitle, setDraftTitle] = useState("");
  const [draftContent, setDraftContent] = useState("");
  const [draftCategoryId, setDraftCategoryId] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [conflict, setConflict] = useState<{
    noteId: string;
    serverNote: NoteItem | null;
    loading: boolean;
  } | null>(null);

  const [editing, setEditing] = useState(false);
  const initial = useRef(true);
  const saveInFlightRef = useRef(false);
  const hydrateDraft = useCallback((note?: NoteItem) => {
    const id = note?.id ?? "NEW";
    setSelectedId(id);
    setConfirmDelete(false);
    setConflict(null);
    setStatusMsg(null);
    setDraftTitle(note?.title ?? "");
    setDraftContent(note?.contentMd ?? "");
    setDraftCategoryId(note?.categoryId ?? "");
    try {
      const raw = localStorage.getItem("insight:draft:" + id);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if ([draft.title, draft.content, draft.category].every(v => typeof v === "string")) {
        setDraftTitle(draft.title);
        setDraftContent(draft.content);
        setDraftCategoryId(draft.category);
        setStatusMsg({ kind: "ok", text: "임시 저장본 복원됨" });
      }
    } catch {
      setStatusMsg({ kind: "err", text: "임시 저장소를 사용할 수 없습니다." });
    }
  }, []);

  const startNewMemo = () => {
    hydrateDraft();
    setEditing(true);
    setEditorMode("live");
  };

  const remember = (title: string, content: string, category: string) => {
    try {
      localStorage.setItem("insight:draft:" + selectedId, JSON.stringify({ title, content, category }));
      setStatusMsg({ kind: "ok", text: "이 기기에 임시 저장됨" });
    } catch {
      setStatusMsg({ kind: "err", text: "임시 저장 실패 · 이동 전에 저장하세요." });
    }
  };

  const clearDraft = () => {
    try { localStorage.removeItem("insight:draft:" + selectedId); } catch { /* 저장소 차단 */ }
  };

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
          if (initial.current) {
            initial.current = false;
            const target = list.find(note => note.id === noteId);
            if (target) setEditing(true);
            if (target || list.length) hydrateDraft(target ?? list[0]);
          } else if (list.length) {
            hydrateDraft(list[0]);
          } else {
            setSelectedId(null);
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
  }, [categoryFilter, hydrateDraft, typeFilter, noteId]);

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
    if (saveInFlightRef.current) return;
    const title = draftTitle.trim();
    const contentMd = draftContent.trim();
    if (!title || !contentMd) {
      setStatusMsg({ kind: "err", text: "제목과 본문을 입력하세요." });
      return;
    }
    saveInFlightRef.current = true;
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
        clearDraft();
        hydrateDraft(created);
        setStatusMsg({ kind: "ok", text: "생성됨" });
      } else if (activeNote) {
        const updated = await updateNote(activeNote.id, activeNote.version, {
          title,
          contentMd,
          categoryId: draftCategoryId === "" ? null : draftCategoryId,
        });
        clearDraft();
        setConflict(null);
        setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
        setStatusMsg(keepVersion(activeNote)
          ? { kind: "ok", text: "저장됨" }
          : { kind: "err", text: "저장됨 · 이 기기에 수정 이력을 보관하지 못했습니다." });
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 412 && activeNote) {
        setConflict({ noteId: activeNote.id, serverNote: null, loading: false });
      }
      setStatusMsg({
        kind: "err",
        text: err instanceof ApiError ? err.message : "저장 실패",
      });
    } finally {
      saveInFlightRef.current = false;
      setSaving(false);
    }
  };

  const handleReloadLatestNote = async () => {
    if (!activeNote) return;
    setConflict((prev) =>
      prev ? { ...prev, loading: true } : { noteId: activeNote.id, serverNote: null, loading: true },
    );
    try {
      const latest = await fetchNote(activeNote.id);
      setNotes((prev) => prev.map((n) => (n.id === latest.id ? latest : n)));
      setConflict({ noteId: latest.id, serverNote: latest, loading: false });
      setStatusMsg({ kind: "ok", text: `서버 최신 버전(v${latest.version}) 확인됨 · 내 초안 유지됨` });
    } catch (err) {
      setConflict((prev) => (prev ? { ...prev, loading: false } : null));
      setStatusMsg({
        kind: "err",
        text: err instanceof ApiError ? err.message : "최신 노트를 불러오지 못했습니다.",
      });
    }
  };

  const handleApplyServerNote = (serverNote: NoteItem) => {
    clearDraft();
    setDraftTitle(serverNote.title);
    setDraftContent(serverNote.contentMd);
    setDraftCategoryId(serverNote.categoryId ?? "");
    setConflict(null);
    setStatusMsg({ kind: "ok", text: `서버 최신 내용(v${serverNote.version})을 적용했습니다.` });
  };

  const handleDelete = async () => {
    if (!activeNote) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      await deleteNote(activeNote.id, activeNote.version);
      try { localStorage.removeItem("insight:versions:" + activeNote.id); } catch { /* 저장소 차단 */ }
      clearDraft();
      setConflict(null);
      setEditing(false);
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
      if (err instanceof ApiError && err.status === 412 && activeNote) {
        setConfirmDelete(false);
        setConflict({ noteId: activeNote.id, serverNote: null, loading: false });
      }
      setStatusMsg({
        kind: "err",
        text: err instanceof ApiError ? err.message : "삭제 실패",
      });
    } finally {
      saveInFlightRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-56px)] overflow-hidden">
      {/* 좌측 노트 목록 패널 */}
      <aside inert={saving} className={`${editing ? "hidden" : "flex"} md:flex w-full md:w-[340px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]/60`}>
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
                      onClick={() => { hydrateDraft(note); setEditing(true); }}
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
                        {note.contentMd.replace(/&nbsp;/g, " ").replace(/[#>*`]/g, "")}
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
      <main className={`${editing ? "flex" : "hidden"} md:flex min-w-0 flex-1 flex-col bg-[var(--bg-app)]`}>
        <button disabled={saving} className="md:hidden p-2 text-left" onClick={() => setEditing(false)}>← 노트 목록</button>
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
            <header className="flex flex-wrap whitespace-nowrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 sm:px-6 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-[11px]">
                  {(["live", "split", "raw"] as const).map((m) => (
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
                      {m === "live" ? "라이브" : m === "split" ? "분할" : "원문"}
                    </button>
                  ))}
                </div>

                <select
                  value={draftCategoryId}
                  disabled={saving} onChange={(e) => { setDraftCategoryId(e.target.value); remember(draftTitle, draftContent, e.target.value); }}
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

              <div className="flex flex-wrap items-center gap-2">
                {statusMsg && !(conflict && activeNote && conflict.noteId === activeNote.id) ? (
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

            {conflict && activeNote && conflict.noteId === activeNote.id ? (
              <div
                role="alert"
                className="mx-3 mt-3 space-y-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-[var(--ink-primary)] sm:mx-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    {conflict.serverNote
                      ? `서버 최신 버전(v${conflict.serverNote.version})과 내 초안을 비교하세요.`
                      : "다른 창에서 이 노트가 이미 수정되었습니다. 작성 중인 초안은 유지됩니다."}
                  </p>
                  {!conflict.serverNote ? (
                    <button
                      type="button"
                      disabled={conflict.loading || saving}
                      onClick={() => void handleReloadLatestNote()}
                      className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                    >
                      {conflict.loading ? "불러오는 중..." : "최신 내용 불러오기"}
                    </button>
                  ) : null}
                </div>
                {conflict.serverNote ? (
                  <div className="space-y-2">
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                      <p className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                        서버 제목: {conflict.serverNote.title}
                      </p>
                      <pre className="mt-1 max-h-32 overflow-y-auto whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {conflict.serverNote.contentMd}
                      </pre>
                    </div>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      아래 편집기에 작성 중인 내 초안은 그대로 유지되어 있습니다.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleApplyServerNote(conflict.serverNote!)}
                        className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                      >
                        서버 내용으로 교체
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSave()}
                        className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-inverse)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                      >
                        내 초안으로 저장
                      </button>
                      <button
                        type="button"
                        onClick={() => setConflict(null)}
                        className="rounded-lg px-2.5 py-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        비교 닫기
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            <fieldset disabled={saving}>
              <NoteConnections key={selectedId + (activeNote?.updatedAt ?? "")} id={selectedId}
                title={draftTitle} content={draftContent} notes={notes}
                onTag={tag => { setSearchQuery(tag); setEditing(false); }}
                onOpen={note => hydrateDraft(note)}
                onInsert={link => {
                  const next = draftContent + "\n" + link;
                  setDraftContent(next);
                  remember(draftTitle, next, draftCategoryId);
                }}
                onRestore={v => {
                  setDraftTitle(v.title);
                  setDraftContent(v.contentMd);
                  setDraftCategoryId(v.categoryId ?? "");
                  remember(v.title, v.contentMd, v.categoryId ?? "");
                }}/>
            </fieldset>
            <div className="px-4 pt-3 sm:px-8 sm:pt-6">
              <input
                type="text"
                maxLength={200}
                value={draftTitle}
                disabled={saving} onChange={(e) => { setDraftTitle(e.target.value); remember(e.target.value, draftContent, draftCategoryId); }}
                placeholder="제목"
                className="w-full bg-transparent text-2xl font-bold tracking-tight text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
            </div>

            <div
              className={`mt-4 grid min-h-0 flex-1 gap-3 px-4 pb-4 sm:gap-6 sm:px-8 sm:pb-8 ${
                editorMode === "split" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
              }`}
            >
              {editorMode === "live" ? (
                <div className="flex min-h-0 flex-1 flex-col">
                  <LiveMarkdownEditor
                    value={draftContent}
                    disabled={saving}
                    onChange={(md) => {
                      setDraftContent(md);
                      remember(draftTitle, md, draftCategoryId);
                    }}
                    ariaLabel="노트 실시간 마크다운 에디터"
                    placeholder={"## 메모\n\n- # 제목, - 목록, > 인용, **강조**를 입력하면 바로 변환됩니다."}
                  />
                </div>
              ) : (
                <>
                  <textarea
                    value={draftContent}
                    disabled={saving}
                    onChange={(e) => {
                      setDraftContent(e.target.value);
                      remember(draftTitle, e.target.value, draftCategoryId);
                    }}
                    placeholder={"## 메모\n\n- Markdown 문법 지원"}
                    className="h-full w-full resize-none rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 font-mono text-[13.5px] leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-brand)] focus:outline-none"
                  />
                  {editorMode === "split" ? (
                    <div className="h-full overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
                      {draftContent.trim() ? (
                        <SimpleMarkdown content={draftContent} />
                      ) : (
                        <p className="text-xs text-[var(--ink-muted)]">미리보기 없음</p>
                      )}
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
