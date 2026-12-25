"use client";

/**
 * 단일 문단 텍스트 선택이 확정되었을 때 4색 선택과 형광펜 즉시 저장·오류 재시도를 제공하는 하단 액션 바 컴포넌트.
 */

import type { HighlightColor } from "@/lib/api/types";
import { getHighlightBgVar, HIGHLIGHT_COLOR_OPTIONS } from "@/lib/highlight/colors";
import type { ParagraphSelection } from "@/lib/highlight/segments";

interface HighlightActionBarProps {
  selection: ParagraphSelection;
  selectedColor: HighlightColor;
  saving: boolean;
  errorMessage: string | null;
  onSelectColor: (color: HighlightColor) => void;
  onSave: () => void;
  onCancel: () => void;
}

export function HighlightActionBar({
  selection,
  selectedColor,
  saving,
  errorMessage,
  onSelectColor,
  onSave,
  onCancel,
}: HighlightActionBarProps) {
  return (
    <div
      role="region"
      aria-label="문장 표시 저장"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-card)]/95 px-4 py-3 shadow-lg backdrop-blur-sm"
    >
      <div className="mx-auto flex max-w-[680px] flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="truncate text-sm text-[var(--ink-primary)]">
            <span
              className="rounded px-1 py-0.5"
              style={{ backgroundColor: getHighlightBgVar(selectedColor) }}
            >
              “{selection.selectedText}”
            </span>
          </p>
          <div className="flex items-center gap-2" role="radiogroup" aria-label="형광펜 색상">
            {HIGHLIGHT_COLOR_OPTIONS.map((option) => {
              const active = option.value === selectedColor;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={option.label}
                  onClick={() => onSelectColor(option.value)}
                  style={{ backgroundColor: option.swatchHex }}
                  className={`h-5 w-5 rounded-full transition-transform ${
                    active ? "scale-110 ring-2 ring-zinc-900 ring-offset-1" : "opacity-75 hover:opacity-100"
                  }`}
                />
              );
            })}
          </div>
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
