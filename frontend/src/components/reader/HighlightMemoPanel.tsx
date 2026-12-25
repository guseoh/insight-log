"use client";

/**
 * 선택된 하이라이트의 색상 변경, 주석 생성·수정·주석만 제거·표시 전체 삭제를 담당하는 패널 컴포넌트.
 * 저장 실패 시 입력값을 보존하고, {@code 412} 버전 충돌 시 최신 내용 다시 불러오기 복구 동선을 제공한다.
 */

import { useState } from "react";
import type { HighlightColor, HighlightItem } from "@/lib/api/types";
import { getHighlightBgVar, HIGHLIGHT_COLOR_OPTIONS } from "@/lib/highlight/colors";

const MAX_MEMO_LENGTH = 1000;

interface HighlightMemoPanelProps {
  highlight: HighlightItem;
  busy: boolean;
  errorMessage: string | null;
  versionConflict: boolean;
  onChangeColor: (color: HighlightColor) => void;
  onSaveMemo: (memo: string) => void;
  onRemoveMemoOnly: () => void;
  onDeleteHighlight: () => void;
  onReloadLatest: () => void;
  onClose: () => void;
}

export function HighlightMemoPanel({
  highlight,
  busy,
  errorMessage,
  versionConflict,
  onChangeColor,
  onSaveMemo,
  onRemoveMemoOnly,
  onDeleteHighlight,
  onReloadLatest,
  onClose,
}: HighlightMemoPanelProps) {
  const [draft, setDraft] = useState(highlight.inlineMemo ?? "");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const overLimit = draft.trim().length > MAX_MEMO_LENGTH;

  return (
    <section
      role="dialog"
      aria-label="하이라이트 주석 편집"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onClose();
        }
      }}
      className="fixed inset-x-0 bottom-0 z-30 max-h-[80vh] overflow-y-auto border-t border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-4 shadow-xl sm:px-6"
    >
      <div className="mx-auto max-w-[680px] space-y-3">
        <div className="flex items-start justify-between gap-3">
          <blockquote
            className="line-clamp-2 rounded px-1.5 py-0.5 text-sm text-[var(--ink-primary)]"
            style={{ backgroundColor: getHighlightBgVar(highlight.colorCode) }}
          >
            “{highlight.selectedText}”
          </blockquote>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg px-2 py-1 text-xs text-[var(--ink-secondary)] hover:bg-zinc-100"
          >
            닫기
          </button>
        </div>

        <div className="flex items-center gap-2" role="radiogroup" aria-label="형광펜 색상 변경">
          <span className="text-xs text-[var(--ink-muted)]">색상</span>
          {HIGHLIGHT_COLOR_OPTIONS.map((option) => {
            const active = option.value === highlight.colorCode;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                disabled={busy}
                aria-checked={active}
                aria-label={option.label}
                onClick={() => {
                  if (!active) {
                    onChangeColor(option.value);
                  }
                }}
                style={{ backgroundColor: option.swatchHex }}
                className={`h-5 w-5 rounded-full transition-transform disabled:opacity-50 ${
                  active ? "scale-110 ring-2 ring-zinc-900 ring-offset-1" : "opacity-75 hover:opacity-100"
                }`}
              />
            );
          })}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="highlight-memo-input" className="block text-xs font-medium text-[var(--ink-secondary)]">
            짧은 주석 (선택 · 버전 v{highlight.version})
          </label>
          <textarea
            id="highlight-memo-input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={3}
            placeholder="이 문장에 떠오른 생각을 짧게 남겨 보세요."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-paper)] p-3 text-sm leading-relaxed text-[var(--ink-primary)] focus:border-zinc-500 focus:outline-none"
          />
          <div className="flex items-center justify-between text-xs">
            <span className={overLimit ? "font-medium text-red-700" : "text-[var(--ink-muted)]"}>
              {draft.trim().length} / {MAX_MEMO_LENGTH}
            </span>
          </div>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className={`space-y-2 rounded-xl border px-3 py-2.5 text-xs ${
              versionConflict
                ? "border-amber-300 bg-amber-50 text-amber-900"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            <p>{errorMessage}</p>
            {versionConflict ? (
              <button
                type="button"
                onClick={onReloadLatest}
                className="rounded-lg bg-amber-900 px-3 py-1 font-medium text-white hover:bg-amber-800"
              >
                최신 내용 불러오기
              </button>
            ) : null}
          </div>
        ) : null}

        {confirmingDelete ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50/70 px-3 py-2.5 text-xs text-red-900">
            <span>형광펜 표시와 주석을 모두 삭제할까요?</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmingDelete(false)}
                className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-red-900 hover:bg-red-50"
              >
                취소
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onDeleteHighlight}
                className="rounded-lg bg-red-700 px-2.5 py-1 font-medium text-white hover:bg-red-800 disabled:opacity-50"
              >
                {busy ? "삭제 중..." : "삭제 확인"}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy || highlight.inlineMemo === null}
                onClick={onRemoveMemoOnly}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--ink-secondary)] hover:bg-zinc-50 disabled:opacity-40"
              >
                주석만 제거
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmingDelete(true)}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-700 hover:bg-red-50 disabled:opacity-40"
              >
                표시 전체 삭제
              </button>
            </div>
            <button
              type="button"
              disabled={busy || overLimit}
              onClick={() => onSaveMemo(draft)}
              className="rounded-lg bg-[var(--accent-ink)] px-4 py-1.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              {busy ? "저장 중..." : errorMessage && !versionConflict ? "다시 시도" : "주석 저장"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
