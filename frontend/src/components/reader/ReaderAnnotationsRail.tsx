"use client";

/**
 * 리더 우측 고정 3탭 인스펙터 레일 컴포넌트.
 * 1) 하이라이트 & 주석 목록·인라인 편집, 2) Markdown 요약 노트 작성/미리보기, 3) 관련 자료·핵심 포인트·생각 질문을 제공한다.
 */

import { useEffect, useState } from "react";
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
import { SimpleMarkdown } from "@/components/markdown/SimpleMarkdown";
import { ExternalLinkIcon, TrashIcon } from "@/components/layout/Icons";

export type ReaderRailTab = "annotations" | "summary" | "sources";

const MAX_MEMO_LENGTH = 1000;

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
  onSelect: () => void;
  onChangeColor: (color: HighlightColor) => void;
  onSaveMemo: (memo: string) => void;
  onRemoveMemoOnly: () => void;
  onDelete: () => void;
  onReloadLatest: () => void;
}

function AnnotationCard({
  highlight,
  active,
  focusMemoNonce,
  busy,
  errorMessage,
  versionConflict,
  onSelect,
  onChangeColor,
  onSaveMemo,
  onRemoveMemoOnly,
  onDelete,
  onReloadLatest,
}: AnnotationCardProps) {
  const [draft, setDraft] = useState(highlight.inlineMemo ?? "");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (active && focusMemoNonce > 0) {
      const textarea = document.getElementById(`rail-memo-${highlight.id}`);
      textarea?.focus();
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
          ? "border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] ring-1 ring-[var(--accent-brand)]/30"
          : "border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)]"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className="mt-1 h-auto w-1 shrink-0 self-stretch rounded-full"
          style={{ backgroundColor: lineVar }}
        />
        <p className="line-clamp-3 text-[13px] leading-relaxed text-[var(--ink-primary)]">
          “{highlight.selectedText}”
        </p>
      </div>

      {!active && highlight.inlineMemo ? (
        <p className="mt-2.5 pl-3.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
          {highlight.inlineMemo}
        </p>
      ) : null}

      {active ? (
        <div className="mt-3 space-y-2.5 border-t border-[var(--border-subtle)] pt-3" onClick={(e) => e.stopPropagation()}>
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
                    aria-label={opt.label}
                    onClick={() => {
                      if (!isSelected) onChangeColor(opt.value);
                    }}
                    style={{ backgroundColor: opt.swatchHex }}
                    className={`h-4 w-4 rounded-full transition-transform disabled:opacity-40 ${
                      isSelected ? "scale-125 ring-2 ring-[var(--ink-primary)] ring-offset-1 ring-offset-[var(--bg-surface)]" : "opacity-75 hover:opacity-100"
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

          {errorMessage ? (
            <div role="alert" className="space-y-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-[var(--ink-primary)]">
              <p>{errorMessage}</p>
              {versionConflict ? (
                <button
                  type="button"
                  onClick={onReloadLatest}
                  className="rounded bg-amber-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-amber-700"
                >
                  최신 내용 불러오기
                </button>
              ) : null}
            </div>
          ) : null}

          {confirmingDelete ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px]">
              <span className="text-[var(--ink-primary)]">삭제할까요?</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmingDelete(false)}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--ink-secondary)]"
                >
                  취소
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onDelete}
                  className="rounded bg-rose-600 px-2 py-0.5 font-medium text-white hover:bg-rose-700 disabled:opacity-50"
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
                className="rounded-lg p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-40"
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
  activeTab: ReaderRailTab;
  onTabChange: (tab: ReaderRailTab) => void;
  highlights: HighlightItem[];
  activeHighlightId: string | null;
  memoPanelRevision: number;
  focusMemoNonce: number;
  memoBusy: boolean;
  memoError: string | null;
  versionConflict: boolean;
  relatedResources: RelatedResource[];
  keyTakeaways: string[];
  reflectionPrompts: string[];
  onSelectHighlight: (highlight: HighlightItem) => void;
  onChangeColor: (highlight: HighlightItem, color: HighlightColor) => void;
  onSaveMemo: (highlight: HighlightItem, memo: string) => void;
  onRemoveMemoOnly: (highlight: HighlightItem) => void;
  onDeleteHighlight: (highlight: HighlightItem) => void;
  onReloadLatest: () => void;
  onSummarySaved: () => void;
}

export function ReaderAnnotationsRail({
  articleId,
  articleTitle,
  activeTab,
  onTabChange,
  highlights,
  activeHighlightId,
  memoPanelRevision,
  focusMemoNonce,
  memoBusy,
  memoError,
  versionConflict,
  relatedResources,
  keyTakeaways,
  reflectionPrompts,
  onSelectHighlight,
  onChangeColor,
  onSaveMemo,
  onRemoveMemoOnly,
  onDeleteHighlight,
  onReloadLatest,
  onSummarySaved,
}: ReaderAnnotationsRailProps) {
  const [summaryNote, setSummaryNote] = useState<NoteItem | null>(null);
  const [summaryTitle, setSummaryTitle] = useState(articleTitle);
  const [summaryContent, setSummaryContent] = useState("");
  const [summaryMode, setSummaryMode] = useState<"write" | "preview">("write");
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [summaryMsg, setSummaryMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [confirmDeleteSummary, setConfirmDeleteSummary] = useState(false);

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
      .catch(() => {
        // 조용히 유지
      })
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

  const handleSaveSummary = async () => {
    const trimmed = summaryContent.trim();
    if (!trimmed) {
      setSummaryMsg({ kind: "err", text: "내용을 입력해 주세요." });
      return;
    }
    setSummaryBusy(true);
    setSummaryMsg(null);
    try {
      const saved = await upsertArticleSummaryNote(articleId, {
        title: summaryTitle.trim() || articleTitle,
        contentMd: trimmed,
      });
      setSummaryNote(saved);
      setSummaryTitle(saved.title);
      setSummaryContent(saved.contentMd);
      setSummaryMsg({ kind: "ok", text: "저장됨" });
      onSummarySaved();
    } catch (err) {
      setSummaryMsg({
        kind: "err",
        text: err instanceof ApiError ? err.message : "저장에 실패했습니다.",
      });
    } finally {
      setSummaryBusy(false);
    }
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
        text: err instanceof ApiError ? err.message : "삭제에 실패했습니다.",
      });
    } finally {
      setSummaryBusy(false);
    }
  };

  const tabs: ReadonlyArray<{ id: ReaderRailTab; label: string; badge?: number }> = [
    { id: "annotations", label: "주석", badge: highlights.length },
    { id: "summary", label: "요약" },
    { id: "sources", label: "자료", badge: relatedResources.length },
  ];

  return (
    <aside
      aria-label="리더 보조 패널"
      className="sticky top-[53px] flex h-[calc(100vh-53px)] w-[340px] shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/55"
    >
      <div role="tablist" className="grid grid-cols-3 border-b border-[var(--border-subtle)] px-2 pt-2">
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
                <span className="rounded-full bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--ink-secondary)]">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === "annotations" ? (
          highlights.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] text-center text-xs text-[var(--ink-muted)]">
              <p>저장된 하이라이트가 없습니다</p>
              <p className="mt-1 text-[11px]">본문 구절을 드래그해 표시</p>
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
                  onSelect={() => onSelectHighlight(item)}
                  onChangeColor={(color) => onChangeColor(item, color)}
                  onSaveMemo={(memo) => onSaveMemo(item, memo)}
                  onRemoveMemoOnly={() => onRemoveMemoOnly(item)}
                  onDelete={() => onDeleteHighlight(item)}
                  onReloadLatest={onReloadLatest}
                />
              ))}
            </div>
          )
        ) : null}

        {activeTab === "summary" ? (
          summaryLoading ? (
            <div className="h-40 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
          ) : (
            <div className="space-y-3">
              <input
                type="text"
                maxLength={200}
                value={summaryTitle}
                onChange={(e) => setSummaryTitle(e.target.value)}
                placeholder="요약 제목"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-brand)] focus:outline-none"
              />

              <div className="flex items-center justify-between">
                <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSummaryMode("write")}
                    className={`rounded-md px-2.5 py-1 font-medium ${summaryMode === "write" ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[var(--shadow-sm)]" : "text-[var(--ink-muted)]"}`}
                  >
                    작성
                  </button>
                  <button
                    type="button"
                    onClick={() => setSummaryMode("preview")}
                    className={`rounded-md px-2.5 py-1 font-medium ${summaryMode === "preview" ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[var(--shadow-sm)]" : "text-[var(--ink-muted)]"}`}
                  >
                    미리보기
                  </button>
                </div>
                {summaryNote ? (
                  <span className="text-[10px] text-[var(--ink-muted)]">{summaryNote.recordedDate}</span>
                ) : null}
              </div>

              {summaryMode === "write" ? (
                <textarea
                  rows={12}
                  value={summaryContent}
                  onChange={(e) => setSummaryContent(e.target.value)}
                  placeholder={"## 핵심 정리\n\n- 포인트 1\n- 포인트 2"}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 font-mono text-xs leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-brand)] focus:outline-none"
                />
              ) : (
                <div className="min-h-[240px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                  {summaryContent.trim() ? (
                    <SimpleMarkdown content={summaryContent} />
                  ) : (
                    <p className="text-xs text-[var(--ink-muted)]">미리 볼 내용이 없습니다.</p>
                  )}
                </div>
              )}

              {summaryMsg ? (
                <p
                  role="status"
                  className={`text-xs ${summaryMsg.kind === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500"}`}
                >
                  {summaryMsg.text}
                </p>
              ) : null}

              {confirmDeleteSummary ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs">
                  <span>요약을 삭제할까요?</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSummary(false)}
                      className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1"
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      disabled={summaryBusy}
                      onClick={() => void handleDeleteSummary()}
                      className="rounded bg-rose-600 px-2 py-1 font-medium text-white"
                    >
                      삭제
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  {summaryNote ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSummary(true)}
                      className="rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-xs text-rose-500 hover:bg-rose-500/10"
                    >
                      삭제
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    disabled={summaryBusy}
                    onClick={() => void handleSaveSummary()}
                    className="rounded-xl bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                  >
                    {summaryBusy ? "저장 중..." : summaryNote ? "수정" : "저장"}
                  </button>
                </div>
              )}
            </div>
          )
        ) : null}

        {activeTab === "sources" ? (
          <div className="space-y-5">
            {relatedResources.length > 0 ? (
              <section className="space-y-2.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  연결 자료
                </h3>
                <ul className="space-y-2.5">
                  {relatedResources.map((r, idx) => (
                    <li
                      key={`${r.type}-${idx}`}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                    >
                      <div className="flex items-center gap-2 text-[10px] text-[var(--ink-muted)]">
                        <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-semibold text-[var(--ink-secondary)]">
                          {RESOURCE_LABEL[r.type]}
                        </span>
                        {r.author ? <span className="truncate">{r.author}</span> : null}
                      </div>
                      {r.url ? (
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
                      <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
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
                <ul className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs leading-relaxed text-[var(--ink-secondary)] list-disc pl-7">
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
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs leading-relaxed text-[var(--ink-primary)]"
                    >
                      {prompt}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
