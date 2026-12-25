"use client";

/**
 * 리더 우측 실시간 분할 노트 정리 스튜디오 패널 컴포넌트.
 * 아티클을 읽으면서 바로 Markdown 노트를 작성·미리보기(`Ctrl+S` 저장)하고,
 * 저장된 하이라이트를 원클릭으로 노트에 인용 삽입할 수 있다.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  deleteArticleSummaryNote,
  fetchArticleSummaryNote,
  upsertArticleSummaryNote,
} from "@/lib/api/client";
import type {
  HighlightColor,
  HighlightItem,
  NoteItem,
  RelatedResource,
  RelatedResourceType,
} from "@/lib/api/types";
import { getHighlightLineVar, HIGHLIGHT_COLOR_OPTIONS } from "@/lib/highlight/colors";
import { LiveMarkdownEditor, type LiveMarkdownEditorHandle } from "@/components/markdown/LiveMarkdownEditor";
import { ExternalLinkIcon, TrashIcon } from "@/components/layout/Icons";

export type ReaderRailTab = "summary" | "annotations" | "sources";

const MAX_MEMO_LENGTH = 1000;

function isPlaceholderUrl(url: string | null): boolean {
  if (!url) return true;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "example.com" || host.endsWith(".example.com") || host === "example.tistory.com";
  } catch {
    return true;
  }
}

const RESOURCE_LABEL: Record<RelatedResourceType, string> = {
  PERSONAL_BLOG: "개인 글",
  EXPERT_ARTICLE: "전문 자료",
  BOOK: "책",
};

interface AnnotationCardProps {
  highlight: HighlightItem;
  active: boolean;
  focusMemoNonce: number;
  busy: boolean;
  errorMessage: string | null;
  versionConflict: boolean;
  conflictReloaded: boolean;
  onSelect: () => void;
  onInsertToNote: () => void;
  onChangeColor: (color: HighlightColor) => void;
  onSaveMemo: (memo: string) => void;
  onRemoveMemoOnly: () => void;
  onDelete: () => void;
  onReloadLatest: () => void;
  onDismissConflict: () => void;
}

function AnnotationCard({
  highlight,
  active,
  focusMemoNonce,
  busy,
  errorMessage,
  versionConflict,
  conflictReloaded,
  onSelect,
  onInsertToNote,
  onChangeColor,
  onSaveMemo,
  onRemoveMemoOnly,
  onDelete,
  onReloadLatest,
  onDismissConflict,
}: AnnotationCardProps) {
  const [draft, setDraft] = useState(highlight.inlineMemo ?? "");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (active && focusMemoNonce > 0) {
      document.getElementById(`rail-memo-${highlight.id}`)?.focus();
    }
  }, [active, focusMemoNonce, highlight.id]);

  const overLimit = draft.trim().length > MAX_MEMO_LENGTH;
  const lineVar = getHighlightLineVar(highlight.colorCode);

  return (
    <div
      id={`rail-highlight-${highlight.id}`}
      onClick={onSelect}
      className={`cursor-pointer rounded-xl border p-3.5 transition-all ${
        active
          ? "border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] ring-1 ring-[var(--accent-brand)]/35"
          : "border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 hover:border-[var(--border-strong)]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <span
            aria-hidden="true"
            className="mt-1 w-1 shrink-0 self-stretch rounded-full"
            style={{ backgroundColor: lineVar }}
          />
          <p className="line-clamp-3 text-[13px] leading-relaxed text-[var(--ink-primary)]">
            “{highlight.selectedText}”
          </p>
        </div>
        <button
          type="button"
          title="오른쪽 노트에 인용 삽입"
          onClick={(e) => {
            e.stopPropagation();
            onInsertToNote();
          }}
          className="shrink-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-brand)] hover:text-[var(--accent-brand)]"
        >
          + 노트
        </button>
      </div>

      {!active && highlight.inlineMemo ? (
        <p className="mt-2 pl-3.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
          {highlight.inlineMemo}
        </p>
      ) : null}

      {active ? (
        <div
          className="mt-3 space-y-2.5 border-t border-[var(--border-subtle)] pt-3"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="형광펜 색상">
              {HIGHLIGHT_COLOR_OPTIONS.map((opt) => {
                const isSelected = opt.value === highlight.colorCode;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    disabled={busy}
                    aria-checked={isSelected}
                    title={`${opt.label} · ${opt.meaning}`}
                    aria-label={`${opt.label} (${opt.meaning})`}
                    onClick={() => {
                      if (!isSelected) onChangeColor(opt.value);
                    }}
                    style={{ backgroundColor: opt.swatchHex }}
                    className={`h-4 w-4 rounded-full transition-transform disabled:opacity-40 ${
                      isSelected
                        ? "scale-125 ring-2 ring-[var(--ink-primary)] ring-offset-1 ring-offset-[var(--bg-surface)]"
                        : "opacity-75 hover:opacity-100"
                    }`}
                  />
                );
              })}
            </div>
            <span className="text-[10px] text-[var(--ink-muted)]">v{highlight.version}</span>
          </div>

          <textarea
            id={`rail-memo-${highlight.id}`}
            rows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="주석 입력 (최대 1,000자)"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5 text-xs leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-brand)] focus:outline-none"
          />

          <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
            <span className={overLimit ? "font-semibold text-rose-500" : ""}>
              {draft.trim().length} / {MAX_MEMO_LENGTH}
            </span>
            {highlight.inlineMemo ? (
              <button
                type="button"
                disabled={busy}
                onClick={onRemoveMemoOnly}
                className="hover:text-[var(--ink-primary)] disabled:opacity-40"
              >
                주석 제거
              </button>
            ) : null}
          </div>

          {conflictReloaded ? (
            <div
              role="status"
              className="space-y-2 rounded-lg border border-sky-500/35 bg-sky-500/10 p-2.5 text-[11px] text-[var(--ink-primary)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-semibold">서버 최신 내용 (v{highlight.version})</span>
                <span className="text-[10px] text-[var(--ink-muted)]">내 초안은 유지됨</span>
              </div>
              <p className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[11px] text-[var(--ink-secondary)]">
                {highlight.inlineMemo && highlight.inlineMemo.trim().length > 0
                  ? highlight.inlineMemo
                  : "(서버에 저장된 주석 없음)"}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setDraft(highlight.inlineMemo ?? "");
                    onDismissConflict();
                  }}
                  className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-[10.5px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-40"
                >
                  서버 내용 적용
                </button>
                <button
                  type="button"
                  disabled={busy || overLimit}
                  onClick={() => onSaveMemo(draft)}
                  className="rounded bg-[var(--accent-primary)] px-2 py-1 text-[10.5px] font-semibold text-[var(--ink-inverse)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40"
                >
                  내 초안으로 저장
                </button>
                <button
                  type="button"
                  onClick={onDismissConflict}
                  className="rounded px-2 py-1 text-[10.5px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  닫기
                </button>
              </div>
            </div>
          ) : null}

          {errorMessage ? (
            <div
              role="alert"
              className="space-y-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px]"
            >
              <p>{errorMessage}</p>
              {versionConflict ? (
                <button
                  type="button"
                  onClick={onReloadLatest}
                  className="rounded bg-amber-600 px-2 py-0.5 text-[10px] font-semibold text-white"
                >
                  최신 내용 불러오기
                </button>
              ) : null}
            </div>
          ) : null}

          {confirmingDelete ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px]">
              <span>삭제할까요?</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmingDelete(false)}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5"
                >
                  취소
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onDelete}
                  className="rounded bg-rose-600 px-2 py-0.5 font-medium text-white disabled:opacity-50"
                >
                  삭제
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={busy}
                aria-label="하이라이트 삭제"
                onClick={() => setConfirmingDelete(true)}
                className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-40"
              >
                <TrashIcon className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={busy || overLimit}
                onClick={() => onSaveMemo(draft)}
                className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40"
              >
                {busy ? "저장 중..." : "저장"}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

interface ReaderAnnotationsRailProps {
  articleId: string;
  articleTitle: string;
  paneWidthClass: string;
  activeTab: ReaderRailTab;
  onTabChange: (tab: ReaderRailTab) => void;
  highlights: HighlightItem[];
  activeHighlightId: string | null;
  memoPanelRevision: number;
  focusMemoNonce: number;
  memoBusy: boolean;
  memoError: string | null;
  versionConflict: boolean;
  conflictReloadedId: string | null;
  incomingQuote: { nonce: number; text: string } | null;
  relatedResources: RelatedResource[];
  keyTakeaways: string[];
  reflectionPrompts: string[];
  onSelectHighlight: (highlight: HighlightItem) => void;
  onChangeColor: (highlight: HighlightItem, color: HighlightColor) => void;
  onSaveMemo: (highlight: HighlightItem, memo: string) => void;
  onRemoveMemoOnly: (highlight: HighlightItem) => void;
  onDeleteHighlight: (highlight: HighlightItem) => void;
  onReloadLatest: () => void;
  onDismissConflict: () => void;
  onSummarySaved: () => void;
}

export function ReaderAnnotationsRail({
  articleId,
  articleTitle,
  paneWidthClass,
  activeTab,
  onTabChange,
  highlights,
  activeHighlightId,
  memoPanelRevision,
  focusMemoNonce,
  memoBusy,
  memoError,
  versionConflict,
  conflictReloadedId,
  incomingQuote,
  relatedResources,
  keyTakeaways,
  reflectionPrompts,
  onSelectHighlight,
  onChangeColor,
  onSaveMemo,
  onRemoveMemoOnly,
  onDeleteHighlight,
  onReloadLatest,
  onDismissConflict,
  onSummarySaved,
}: ReaderAnnotationsRailProps) {
  const [summaryNote, setSummaryNote] = useState<NoteItem | null>(null);
  const [summaryTitle, setSummaryTitle] = useState(articleTitle);
  const [summaryContent, setSummaryContent] = useState("");
  const [summaryMode, setSummaryMode] = useState<"live" | "raw">("live");
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [summaryMsg, setSummaryMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [summaryConflict, setSummaryConflict] = useState(false);
  const [summaryServerNote, setSummaryServerNote] = useState<NoteItem | null>(null);
  const [confirmDeleteSummary, setConfirmDeleteSummary] = useState(false);
  const liveEditorRef = useRef<LiveMarkdownEditorHandle | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const handledQuoteNonceRef = useRef<number>(0);

  useEffect(() => {
    let cancelled = false;
    fetchArticleSummaryNote(articleId)
      .then((res) => {
        if (!cancelled) {
          setSummaryNote(res.note);
          setSummaryTitle(res.note?.title ?? articleTitle);
          setSummaryContent(res.note?.contentMd ?? "");
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setSummaryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [articleId, articleTitle]);

  useEffect(() => {
    if (!activeHighlightId || activeTab !== "annotations") return;
    document.getElementById(`rail-highlight-${activeHighlightId}`)?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [activeHighlightId, activeTab]);

  const isDirty =
    summaryNote === null
      ? summaryContent.trim().length > 0
      : summaryTitle !== summaryNote.title || summaryContent !== summaryNote.contentMd;

  const handleSaveSummary = useCallback(async () => {
    const trimmed = summaryContent.trim();
    if (!trimmed) {
      setSummaryMsg({ kind: "err", text: "내용을 입력해 주세요." });
      return;
    }
    setSummaryBusy(true);
    setSummaryMsg(null);
    setSummaryConflict(false);
    try {
      const saved = await upsertArticleSummaryNote(
        articleId,
        {
          title: summaryTitle.trim() || articleTitle,
          contentMd: trimmed,
        },
        summaryNote?.version,
      );
      setSummaryNote(saved);
      setSummaryTitle(saved.title);
      setSummaryContent(saved.contentMd);
      setSummaryServerNote(null);
      setSummaryMsg({ kind: "ok", text: "저장됨" });
      onSummarySaved();
    } catch (err) {
      if (err instanceof ApiError && err.status === 412) {
        setSummaryConflict(true);
      }
      setSummaryMsg({
        kind: "err",
        text: err instanceof ApiError ? err.message : "저장 실패",
      });
    } finally {
      setSummaryBusy(false);
    }
  }, [articleId, articleTitle, onSummarySaved, summaryContent, summaryNote, summaryTitle]);

  const handleReloadSummaryLatest = useCallback(async () => {
    setSummaryBusy(true);
    try {
      const res = await fetchArticleSummaryNote(articleId);
      setSummaryNote(res.note);
      setSummaryServerNote(res.note);
      setSummaryConflict(false);
      setSummaryMsg({ kind: "ok", text: "최신 요약 불러옴 · 내 초안 유지됨" });
    } catch (err) {
      setSummaryMsg({
        kind: "err",
        text: err instanceof ApiError ? err.message : "최신 요약을 불러오지 못했습니다.",
      });
    } finally {
      setSummaryBusy(false);
    }
  }, [articleId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        if (activeTab === "summary") {
          event.preventDefault();
          void handleSaveSummary();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, handleSaveSummary]);

  const insertSnippet = useCallback((snippet: string) => {
    if (summaryMode === "live" && liveEditorRef.current) {
      liveEditorRef.current.appendMarkdown(snippet);
      return;
    }
    setSummaryContent((prev) => {
      const prefix = prev.trim().length === 0 ? "" : prev.endsWith("\n") ? "\n" : "\n\n";
      return `${prev}${prefix}${snippet}`;
    });
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }, [summaryMode]);

  useEffect(() => {
    if (!incomingQuote || incomingQuote.nonce <= handledQuoteNonceRef.current) return;
    handledQuoteNonceRef.current = incomingQuote.nonce;
    const frame = window.requestAnimationFrame(() => {
      insertSnippet(incomingQuote.text);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [incomingQuote, insertSnippet]);

  const insertHighlightQuote = (h: HighlightItem) => {
    const lines = [`> ${h.selectedText}`];
    if (h.inlineMemo) {
      lines.push("", `- ${h.inlineMemo}`);
    }
    onTabChange("summary");
    insertSnippet(lines.join("\n"));
  };

  const insertAllHighlights = () => {
    if (highlights.length === 0) return;
    const block = highlights
      .map((h) => (h.inlineMemo ? `> ${h.selectedText}\n\n- ${h.inlineMemo}` : `> ${h.selectedText}`))
      .join("\n\n");
    insertSnippet(`## 발췌 하이라이트\n\n${block}`);
  };

  const handleDeleteSummary = async () => {
    setSummaryBusy(true);
    setSummaryMsg(null);
    try {
      await deleteArticleSummaryNote(articleId);
      setSummaryNote(null);
      setSummaryTitle(articleTitle);
      setSummaryContent("");
      setConfirmDeleteSummary(false);
      setSummaryMsg({ kind: "ok", text: "삭제됨" });
    } catch (err) {
      setSummaryMsg({
        kind: "err",
        text: err instanceof ApiError ? err.message : "삭제 실패",
      });
    } finally {
      setSummaryBusy(false);
    }
  };

  const tabs: ReadonlyArray<{ id: ReaderRailTab; label: string; badge?: number }> = [
    { id: "summary", label: "노트 정리" },
    { id: "annotations", label: "하이라이트", badge: highlights.length },
    { id: "sources", label: "참고 자료", badge: relatedResources.length },
  ];

  return (
    <aside
      aria-label="실시간 노트 정리 스튜디오"
      className={`flex h-full shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[width] duration-200 ${paneWidthClass}`}
    >
      {/* 상단 탭 */}
      <div role="tablist" className="grid grid-cols-3 border-b border-[var(--border-subtle)] px-3 pt-2">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center justify-center gap-1.5 border-b-2 pb-2.5 pt-1 text-xs font-semibold transition-colors ${
                active
                  ? "border-[var(--accent-brand)] text-[var(--ink-primary)]"
                  : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 ? (
                <span className="rounded-full bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] tabular-nums text-[var(--ink-secondary)]">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* 본문 */}
      {activeTab === "summary" ? (
        summaryLoading ? (
          <div className="p-5">
            <div className="h-64 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col p-4">
            {/* 노트 제목 */}
            <input
              type="text"
              maxLength={200}
              value={summaryTitle}
              onChange={(e) => setSummaryTitle(e.target.value)}
              placeholder="노트 제목"
              className="w-full bg-transparent pb-2 text-[15px] font-bold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />

            {/* 요약 충돌 해결 패널 */}
            {summaryConflict || summaryServerNote ? (
              <div
                role="alert"
                className="mb-3 space-y-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-2.5 text-[11px] text-[var(--ink-primary)]"
              >
                {summaryServerNote ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-semibold">서버 최신 요약 (v{summaryServerNote.version})</span>
                      <span className="text-[10px] text-[var(--ink-muted)]">내 초안은 유지됨</span>
                    </div>
                    <p className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[11px] text-[var(--ink-secondary)]">
                      {summaryServerNote.contentMd}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={summaryBusy}
                        onClick={() => {
                          setSummaryTitle(summaryServerNote.title);
                          setSummaryContent(summaryServerNote.contentMd);
                          setSummaryServerNote(null);
                          setSummaryMsg({ kind: "ok", text: "서버 최신 내용 적용됨" });
                        }}
                        className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 font-medium"
                      >
                        서버 내용 적용
                      </button>
                      <button
                        type="button"
                        disabled={summaryBusy}
                        onClick={() => void handleSaveSummary()}
                        className="rounded bg-[var(--accent-primary)] px-2 py-1 font-semibold text-[var(--ink-inverse)]"
                      >
                        내 초안으로 저장
                      </button>
                      <button
                        type="button"
                        onClick={() => setSummaryServerNote(null)}
                        className="rounded px-2 py-1 text-[var(--ink-muted)]"
                      >
                        닫기
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>다른 창에서 요약이 수정되었습니다.</span>
                    <button
                      type="button"
                      disabled={summaryBusy}
                      onClick={() => void handleReloadSummaryLatest()}
                      className="rounded bg-amber-600 px-2 py-1 text-[10.5px] font-semibold text-white"
                    >
                      최신 내용 불러오기
                    </button>
                  </div>
                )}
              </div>
            ) : null}

            {/* TipTap 실시간 라이브 마크다운 / 원문 전환 에디터 */}
            {summaryMode === "live" ? (
              <LiveMarkdownEditor
                ref={liveEditorRef}
                value={summaryContent}
                onChange={setSummaryContent}
                disabled={summaryBusy}
                ariaLabel="아티클 실시간 노트 정리"
                placeholder={"## 핵심 요약\n\n- # 제목, - 목록, > 인용, **강조**를 입력하면 바로 서식이 적용됩니다.\n- Ctrl+S로 바로 저장됩니다."}
                toolbarExtra={
                  <>
                    {highlights.length > 0 ? (
                      <button
                        type="button"
                        onClick={insertAllHighlights}
                        className="rounded bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent-brand)] hover:opacity-85"
                      >
                        + 표시
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setSummaryMode("raw")}
                      className="rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-0.5 text-[10.5px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    >
                      원문
                    </button>
                  </>
                }
              />
            ) : (
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="mb-2.5 flex items-center justify-between border-y border-[var(--border-subtle)] py-1.5 text-[11px]">
                  <span className="text-[var(--ink-muted)]">Markdown 원문 모드</span>
                  <div className="flex items-center gap-1.5">
                    {highlights.length > 0 ? (
                      <button
                        type="button"
                        onClick={insertAllHighlights}
                        className="rounded bg-[var(--accent-soft)] px-2 py-0.5 font-medium text-[var(--accent-brand)]"
                      >
                        + 표시
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setSummaryMode("live")}
                      className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--ink-primary)]"
                    >
                      라이브 보기
                    </button>
                  </div>
                </div>
                <textarea
                  ref={textareaRef}
                  value={summaryContent}
                  onChange={(e) => setSummaryContent(e.target.value)}
                  placeholder={"## 핵심 요약\n\n- Markdown 원문을 직접 편집합니다."}
                  className="min-h-0 flex-1 w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-4 font-mono text-[13px] leading-[1.75] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-brand)] focus:outline-none"
                />
              </div>
            )}

            {/* 하단 저장 바 */}
            <div className="mt-3 flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2 text-[11px]">
                {summaryNote && !confirmDeleteSummary ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteSummary(true)}
                    className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                    title="노트 삭제"
                  >
                    <TrashIcon className="h-3.5 w-3.5" />
                  </button>
                ) : null}
                {confirmDeleteSummary ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSummary(false)}
                      className="rounded border border-[var(--border-subtle)] px-2 py-0.5"
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      disabled={summaryBusy}
                      onClick={() => void handleDeleteSummary()}
                      className="rounded bg-rose-600 px-2 py-0.5 font-medium text-white"
                    >
                      삭제
                    </button>
                  </div>
                ) : summaryMsg ? (
                  <span
                    role="status"
                    className={
                      summaryMsg.kind === "ok"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-500"
                    }
                  >
                    {summaryMsg.text}
                  </span>
                ) : isDirty ? (
                  <span className="text-amber-600 dark:text-amber-400">저장되지 않음</span>
                ) : summaryNote ? (
                  <span className="text-[var(--ink-muted)]">저장됨 · {summaryNote.recordedDate}</span>
                ) : (
                  <span className="text-[var(--ink-muted)]">Ctrl+S 저장</span>
                )}
              </div>

              <button
                type="button"
                disabled={summaryBusy}
                onClick={() => void handleSaveSummary()}
                className="rounded-lg bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
              >
                {summaryBusy ? "저장 중..." : summaryNote ? "노트 저장" : "노트 저장"}
              </button>
            </div>
          </div>
        )
      ) : null}

      {activeTab === "annotations" ? (
        <div className="flex-1 overflow-y-auto p-4">
          {highlights.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] text-xs text-[var(--ink-muted)]">
              <p>저장된 하이라이트가 없습니다</p>
            </div>
          ) : (
            <div className="space-y-3">
              {highlights.map((item) => (
                <AnnotationCard
                  key={`${item.id}-${item.id === activeHighlightId ? memoPanelRevision : 0}`}
                  highlight={item}
                  active={item.id === activeHighlightId}
                  focusMemoNonce={focusMemoNonce}
                  busy={memoBusy}
                  errorMessage={item.id === activeHighlightId ? memoError : null}
                  versionConflict={item.id === activeHighlightId ? versionConflict : false}
                  conflictReloaded={item.id === conflictReloadedId}
                  onSelect={() => onSelectHighlight(item)}
                  onInsertToNote={() => insertHighlightQuote(item)}
                  onChangeColor={(color) => onChangeColor(item, color)}
                  onSaveMemo={(memo) => onSaveMemo(item, memo)}
                  onRemoveMemoOnly={() => onRemoveMemoOnly(item)}
                  onDelete={() => onDeleteHighlight(item)}
                  onReloadLatest={onReloadLatest}
                  onDismissConflict={onDismissConflict}
                />
              ))}
            </div>
          )}
        </div>
      ) : null}

      {activeTab === "sources" ? (
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {relatedResources.length > 0 ? (
            <section className="space-y-2.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                연결 자료
              </h3>
              <ul className="space-y-2.5">
                {relatedResources.map((r, idx) => (
                  <li
                    key={`${r.type}-${idx}`}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3.5"
                  >
                    <div className="flex items-center gap-2 text-[10.5px] text-[var(--ink-muted)]">
                      <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-semibold text-[var(--ink-secondary)]">
                        {RESOURCE_LABEL[r.type]}
                      </span>
                      {r.author ? <span className="truncate">{r.author}</span> : null}
                    </div>
                    {r.url && !isPlaceholderUrl(r.url) ? (
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 flex items-start gap-1 text-[13px] font-semibold text-[var(--ink-primary)] hover:text-[var(--accent-brand)]"
                      >
                        <span className="leading-snug">{r.title}</span>
                        <ExternalLinkIcon className="mt-0.5 h-3 w-3 shrink-0" />
                      </a>
                    ) : (
                      <p className="mt-1.5 text-[13px] font-semibold leading-snug text-[var(--ink-primary)]">
                        {r.title}
                      </p>
                    )}
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {r.reason}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {keyTakeaways.length > 0 ? (
            <section className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                핵심 논점
              </h3>
              <ul className="list-disc space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3.5 pl-7 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {keyTakeaways.map((item, idx) => (
                  <li key={`t-${idx}`}>{item}</li>
                ))}
              </ul>
            </section>
          ) : null}

          {reflectionPrompts.length > 0 ? (
            <section className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                사유의 질문
              </h3>
              <ul className="space-y-2">
                {reflectionPrompts.map((prompt, idx) => (
                  <li
                    key={`q-${idx}`}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-primary)]"
                  >
                    {prompt}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}
    </aside>
  );
}
