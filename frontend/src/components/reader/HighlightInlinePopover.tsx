"use client";

/**
 * 본문 내 기존 형광펜({@code <mark>}) 클릭 시 바로 위에 표시되는 인라인 빠른 편집 팝오버.
 * 우측 패널로 이동하지 않고도 색상 변경, 주석 미리보기·편집, 노트 인용 삽입, 삭제를 수행할 수 있다.
 */

import { useEffect, useState } from "react";
import type { HighlightColor, HighlightItem } from "@/lib/api/types";
import { HIGHLIGHT_COLOR_OPTIONS } from "@/lib/highlight/colors";
import { MessageIcon, TrashIcon } from "@/components/layout/Icons";
import type { FloatingAnchor } from "./FloatingHighlightToolbar";

interface HighlightInlinePopoverProps {
  highlight: HighlightItem;
  anchor: FloatingAnchor;
  busy: boolean;
  onChangeColor: (color: HighlightColor) => void;
  onEditMemo: () => void;
  onInsertToNote: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function HighlightInlinePopover({
  highlight,
  anchor,
  busy,
  onChangeColor,
  onEditMemo,
  onInsertToNote,
  onDelete,
  onClose,
}: HighlightInlinePopoverProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-highlight-popover='true']")) return;
      if (target?.closest(`#highlight-${highlight.id}`)) return;
      onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [highlight.id, onClose]);

  const styleTop =
    anchor.placement === "above" ? `${Math.max(64, anchor.top - 56)}px` : `${anchor.top + 10}px`;
  const clampedLeft = Math.max(170, Math.min(window.innerWidth - 170, anchor.left));
  const currentOption = HIGHLIGHT_COLOR_OPTIONS.find((o) => o.value === highlight.colorCode);

  return (
    <div
      role="dialog"
      aria-label="하이라이트 빠른 편집"
      data-highlight-popover="true"
      style={{ top: styleTop, left: `${clampedLeft}px`, transform: "translateX(-50%)" }}
      className="animate-pop-in fixed z-50 flex flex-col items-center gap-1.5"
    >
      <div className="flex items-center gap-1 rounded-full border border-zinc-700/80 bg-zinc-900/95 px-2.5 py-1.5 text-white shadow-[var(--shadow-pop)] backdrop-blur-md">
        <div className="flex items-center gap-1.5 pr-1.5" role="radiogroup" aria-label="형광펜 색상 변경">
          {HIGHLIGHT_COLOR_OPTIONS.map((option) => {
            const selected = option.value === highlight.colorCode;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={busy}
                title={`${option.label} · ${option.meaning}`}
                aria-label={`${option.label} (${option.meaning})`}
                onClick={() => {
                  if (!selected) onChangeColor(option.value);
                }}
                style={{ backgroundColor: option.swatchHex }}
                className={`h-4 w-4 rounded-full transition-transform disabled:opacity-40 ${
                  selected ? "scale-125 ring-2 ring-white ring-offset-1 ring-offset-zinc-900" : "opacity-80 hover:scale-110 hover:opacity-100"
                }`}
              />
            );
          })}
        </div>

        <span className="h-4 w-px bg-white/15" aria-hidden="true" />

        <button
          type="button"
          disabled={busy}
          onClick={onEditMemo}
          className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-zinc-100 hover:bg-white/12 disabled:opacity-40"
        >
          <MessageIcon className="h-3.5 w-3.5" />
          {highlight.inlineMemo ? "주석 보기" : "주석 추가"}
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={onInsertToNote}
          className="rounded-full px-2 py-1 text-xs font-medium text-amber-200 hover:bg-white/12 disabled:opacity-40"
        >
          + 노트
        </button>

        {confirmingDelete ? (
          <button
            type="button"
            disabled={busy}
            onClick={onDelete}
            className="rounded-full bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
          >
            삭제 확인
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            aria-label="하이라이트 삭제"
            title="하이라이트 삭제"
            onClick={() => setConfirmingDelete(true)}
            className="rounded-full p-1.5 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300 disabled:opacity-40"
          >
            <TrashIcon className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {highlight.inlineMemo || currentOption ? (
        <div className="max-w-[300px] rounded-xl border border-zinc-700/70 bg-zinc-900/95 px-3 py-1.5 text-[11px] text-zinc-200 shadow-[var(--shadow-md)]">
          <span className="font-semibold text-amber-200/90">
            {currentOption?.meaning}
          </span>
          {highlight.inlineMemo ? (
            <p className="mt-0.5 line-clamp-2 text-zinc-300">{highlight.inlineMemo}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
