"use client";

/**
 * 단일 문단 텍스트 선택이 확정되었을 때 형광펜 즉시 저장 및 오류 재시도를 제공하는 하단 액션 바 컴포넌트.
 */

import type { ParagraphSelection } from "@/lib/highlight/segments";

interface HighlightActionBarProps {
  selection: ParagraphSelection;
  saving: boolean;
  errorMessage: string | null;
  onSave: () => void;
  onCancel: () => void;
}

export function HighlightActionBar({
  selection,
  saving,
  errorMessage,
  onSave,
  onCancel,
}: HighlightActionBarProps) {
  return (
    <div
      role="region"
      aria-label="문장 표시 저장"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-card)]/95 px-4 py-3 shadow-lg backdrop-blur-sm"
    >
      <div className="mx-auto flex max-w-[680px] flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate text-sm text-[var(--ink-primary)]">
            <span className="rounded bg-[var(--mark-yellow)] px-1 py-0.5">“{selection.selectedText}”</span>
          </p>
          {errorMessage ? (
            <p role="alert" className="text-xs text-red-700">
              {errorMessage}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-sm text-[var(--ink-secondary)] hover:bg-zinc-50 disabled:opacity-50"
          >
            취소
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onSave}
            className="rounded-lg bg-[var(--accent-ink)] px-3.5 py-1.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {saving ? "저장 중..." : errorMessage ? "다시 시도" : "형광펜 표시"}
          </button>
        </div>
      </div>
    </div>
  );
}
