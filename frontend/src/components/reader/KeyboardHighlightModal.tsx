"use client";

/**
 * 마우스 드래그 없이 키보드만으로 문단과 UTF-16 구절 범위를 선택해 형광펜을 저장하는 접근성 모달 컴포넌트.
 */

import { useState } from "react";
import type { ArticleBlock, HighlightColor } from "@/lib/api/types";
import { getHighlightBgVar, HIGHLIGHT_COLOR_OPTIONS } from "@/lib/highlight/colors";
import { stepUtf16Boundary, type ParagraphSelection } from "@/lib/highlight/segments";

interface KeyboardHighlightModalProps {
  open: boolean;
  blocks: ArticleBlock[];
  onCommit: (selection: ParagraphSelection, color: HighlightColor) => void;
  onClose: () => void;
}

export function KeyboardHighlightModal({
  open,
  blocks,
  onCommit,
  onClose,
}: KeyboardHighlightModalProps) {
  const selectableBlocks = blocks.filter((b) => b.blockType !== "IMAGE");
  const [selectedBlockId, setSelectedBlockId] = useState<string>(selectableBlocks[0]?.id ?? "");
  const [rangeStart, setRangeStart] = useState(0);
  const [rangeEnd, setRangeEnd] = useState(8);
  const [color, setColor] = useState<HighlightColor>("YELLOW");

  if (!open || selectableBlocks.length === 0) return null;

  const block = selectableBlocks.find((b) => b.id === selectedBlockId) ?? selectableBlocks[0];
  const safeStart = Math.max(0, Math.min(rangeStart, Math.max(0, block.contentText.length - 1)));
  const safeEnd = Math.max(
    stepUtf16Boundary(block.contentText, safeStart, 1),
    Math.min(rangeEnd, block.contentText.length),
  );
  const previewText = block.contentText.slice(safeStart, safeEnd);

  const adjustStart = (delta: -1 | 1, steps = 1) => {
    let next = safeStart;
    for (let i = 0; i < steps; i += 1) {
      const candidate = stepUtf16Boundary(block.contentText, next, delta);
      if (candidate >= safeEnd) break;
      next = candidate;
    }
    setRangeStart(next);
  };

  const adjustEnd = (delta: -1 | 1, steps = 1) => {
    let next = safeEnd;
    for (let i = 0; i < steps; i += 1) {
      const candidate = stepUtf16Boundary(block.contentText, next, delta);
      if (candidate <= safeStart) break;
      next = candidate;
    }
    setRangeEnd(next);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="키보드 구절 선택"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] overflow-y-auto w-full max-w-[560px] space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-pop)]"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">키보드 구절 선택</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]"
          >
            닫기
          </button>
        </div>

        <select
          autoFocus
          aria-label="표시할 문단"
          value={block.id}
          onChange={(e) => {
            const nextBlock = selectableBlocks.find((b) => b.id === e.target.value);
            setSelectedBlockId(e.target.value);
            setRangeStart(0);
            setRangeEnd(Math.min(10, nextBlock?.contentText.length ?? 10));
          }}
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs text-[var(--ink-primary)]"
        >
          {selectableBlocks.map((b, idx) => (
            <option key={b.id} value={b.id}>
              {idx + 1}. {b.contentText.slice(0, 48)}
              {b.contentText.length > 48 ? "…" : ""}
            </option>
          ))}
        </select>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3.5 text-sm leading-relaxed text-[var(--ink-primary)]">
          <span className="text-[var(--ink-muted)]">{block.contentText.slice(0, safeStart)}</span>
          <mark
            className="insight-mark"
            style={{ backgroundColor: getHighlightBgVar(color) }}
          >
            {previewText}
          </mark>
          <span className="text-[var(--ink-muted)]">{block.contentText.slice(safeEnd)}</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[var(--ink-muted)]">시작</span>
            <button type="button" onClick={() => adjustStart(-1)} className="rounded border border-[var(--border-subtle)] px-2 py-1 hover:bg-[var(--bg-subtle)]">−1</button>
            <button type="button" onClick={() => adjustStart(1)} className="rounded border border-[var(--border-subtle)] px-2 py-1 hover:bg-[var(--bg-subtle)]">+1</button>
            <button type="button" onClick={() => adjustStart(1, 5)} className="rounded border border-[var(--border-subtle)] px-2 py-1 hover:bg-[var(--bg-subtle)]">+5</button>
            <span className="ml-2 text-[var(--ink-muted)]">끝</span>
            <button type="button" onClick={() => adjustEnd(-1)} className="rounded border border-[var(--border-subtle)] px-2 py-1 hover:bg-[var(--bg-subtle)]">−1</button>
            <button type="button" onClick={() => adjustEnd(1)} className="rounded border border-[var(--border-subtle)] px-2 py-1 hover:bg-[var(--bg-subtle)]">+1</button>
            <button type="button" onClick={() => adjustEnd(1, 5)} className="rounded border border-[var(--border-subtle)] px-2 py-1 hover:bg-[var(--bg-subtle)]">+5</button>
          </div>
          <div className="flex items-center gap-1.5">
            {HIGHLIGHT_COLOR_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-label={opt.label}
                onClick={() => setColor(opt.value)}
                style={{ backgroundColor: opt.swatchHex }}
                className={`h-5 w-5 rounded-full ${color === opt.value ? "ring-2 ring-[var(--ink-primary)] ring-offset-2 ring-offset-[var(--bg-elevated)]" : "opacity-75"}`}
              />
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            취소
          </button>
          <button
            type="button"
            disabled={previewText.trim().length === 0}
            onClick={() => {
              onCommit(
                {
                  blockId: block.id,
                  startOffset: safeStart,
                  endOffset: safeEnd,
                  selectedText: previewText,
                },
                color,
              );
              onClose();
            }}
            className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40"
          >
            형광펜 저장
          </button>
        </div>
      </div>
    </div>
  );
}
