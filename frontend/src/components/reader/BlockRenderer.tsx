"use client";

/**
 * 단일 본문 문단 블록을 렌더링하며, UTF-16 오프셋 하이라이트 {@code <mark>} 표시와
 * 마우스 없이 키보드만으로 구절 범위를 선택해 저장하는 접근성 도구를 제공하는 컴포넌트.
 */

import { useState } from "react";
import type { ArticleBlock, HighlightItem } from "@/lib/api/types";
import { getHighlightMarkClass } from "@/lib/highlight/colors";
import {
  splitBlockSegments,
  stepUtf16Boundary,
  type ParagraphSelection,
} from "@/lib/highlight/segments";

interface BlockRendererProps {
  block: ArticleBlock;
  highlights: HighlightItem[];
  activeHighlightId: string | null;
  onSelectHighlight: (highlight: HighlightItem) => void;
  onKeyboardSelectionCommit: (selection: ParagraphSelection) => void;
  registerBlockRef: (blockId: string, element: HTMLElement | null) => void;
}

export function BlockRenderer({
  block,
  highlights,
  activeHighlightId,
  onSelectHighlight,
  onKeyboardSelectionCommit,
  registerBlockRef,
}: BlockRendererProps) {
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [rangeStart, setRangeStart] = useState(0);
  const [rangeEnd, setRangeEnd] = useState(() =>
    Math.min(block.contentText.length, stepUtf16Boundary(block.contentText, 0, 1) * 4),
  );

  const segments = splitBlockSegments(block.contentText, highlights);

  const openKeyboardSelector = () => {
    const initialStart = 0;
    let initialEnd = 0;
    for (let i = 0; i < 6 && initialEnd < block.contentText.length; i += 1) {
      initialEnd = stepUtf16Boundary(block.contentText, initialEnd, 1);
    }
    setRangeStart(initialStart);
    setRangeEnd(Math.max(stepUtf16Boundary(block.contentText, 0, 1), initialEnd));
    setKeyboardOpen(true);
  };

  const adjustStart = (delta: -1 | 1, steps = 1) => {
    setRangeStart((prev) => {
      let next = prev;
      for (let i = 0; i < steps; i += 1) {
        const candidate = stepUtf16Boundary(block.contentText, next, delta);
        if (candidate >= rangeEnd) return next;
        next = candidate;
      }
      return next;
    });
  };

  const adjustEnd = (delta: -1 | 1, steps = 1) => {
    setRangeEnd((prev) => {
      let next = prev;
      for (let i = 0; i < steps; i += 1) {
        const candidate = stepUtf16Boundary(block.contentText, next, delta);
        if (candidate <= rangeStart) return next;
        next = candidate;
      }
      return next;
    });
  };

  const previewText = block.contentText.slice(rangeStart, rangeEnd);

  const renderedContent = segments.map((segment) => {
    if (!segment.highlight) {
      return <span key={segment.key}>{segment.text}</span>;
    }
    const item = segment.highlight;
    const isActive = activeHighlightId === item.id;
    return (
      <mark
        key={segment.key}
        id={`highlight-${item.id}`}
        role="button"
        tabIndex={0}
        aria-label={`표시된 문장: ${item.selectedText}${item.inlineMemo ? ", 주석 있음" : ""}`}
        onClick={() => onSelectHighlight(item)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelectHighlight(item);
          }
        }}
        className={`insight-mark ${getHighlightMarkClass(item.colorCode)} ${isActive ? "insight-mark-active" : ""}`}
      >
        {segment.text}
        {item.inlineMemo ? (
          <span
            aria-hidden="true"
            className="ml-0.5 inline-block align-super text-[10px] font-semibold text-amber-800"
          >
            ●
          </span>
        ) : null}
      </mark>
    );
  });

  return (
    <div id={`block-${block.id}`} data-observe-block-id={block.id} className="group space-y-1.5">
      {block.blockType === "HEADING" ? (
        <h2
          ref={(el) => registerBlockRef(block.id, el)}
          data-block-id={block.id}
          className="pt-4 text-xl font-semibold leading-snug tracking-tight text-[var(--ink-primary)]"
        >
          {renderedContent}
        </h2>
      ) : block.blockType === "QUOTE" ? (
        <blockquote
          ref={(el) => registerBlockRef(block.id, el)}
          data-block-id={block.id}
          className="border-l-2 border-zinc-400 pl-4 text-[17px] leading-[1.85] text-[var(--ink-secondary)]"
        >
          {renderedContent}
        </blockquote>
      ) : (
        <p
          ref={(el) => registerBlockRef(block.id, el)}
          data-block-id={block.id}
          className="text-[17px] leading-[1.85] text-[var(--ink-primary)]"
        >
          {renderedContent}
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => (keyboardOpen ? setKeyboardOpen(false) : openKeyboardSelector())}
          className="rounded px-1.5 py-0.5 text-[11px] text-[var(--ink-muted)] opacity-75 transition-opacity hover:bg-zinc-100 hover:text-[var(--ink-primary)] focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
        >
          {keyboardOpen ? "키보드 선택 닫기" : "키보드로 구절 선택"}
        </button>
      </div>

      {keyboardOpen ? (
        <div
          aria-label="키보드 문단 구절 선택"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setKeyboardOpen(false);
            }
          }}
          className="min-w-0 space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-xs"
        >
          <p className="break-words leading-relaxed text-[var(--ink-primary)]">
            선택 미리보기:{" "}
            <span className="rounded bg-[var(--mark-yellow)] px-1 py-0.5 font-medium">
              {previewText}
            </span>
          </p>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-[var(--ink-muted)]">시작:</span>
            <button
              type="button"
              onClick={() => adjustStart(-1)}
              className="rounded border border-[var(--border-subtle)] px-2 py-1 hover:bg-zinc-50"
            >
              ← 이전
            </button>
            <button
              type="button"
              onClick={() => adjustStart(1)}
              className="rounded border border-[var(--border-subtle)] px-2 py-1 hover:bg-zinc-50"
            >
              다음 →
            </button>
            <button
              type="button"
              onClick={() => adjustStart(1, 5)}
              className="rounded border border-[var(--border-subtle)] px-2 py-1 hover:bg-zinc-50"
            >
              +5자
            </button>
            <span className="ml-1 text-[var(--ink-muted)] sm:ml-2">끝:</span>
            <button
              type="button"
              onClick={() => adjustEnd(-1)}
              className="rounded border border-[var(--border-subtle)] px-2 py-1 hover:bg-zinc-50"
            >
              ← 줄이기
            </button>
            <button
              type="button"
              onClick={() => adjustEnd(1)}
              className="rounded border border-[var(--border-subtle)] px-2 py-1 hover:bg-zinc-50"
            >
              늘리기 →
            </button>
            <button
              type="button"
              onClick={() => adjustEnd(1, 5)}
              className="rounded border border-[var(--border-subtle)] px-2 py-1 hover:bg-zinc-50"
            >
              +5자
            </button>
            <button
              type="button"
              disabled={previewText.trim().length === 0}
              onClick={() => {
                onKeyboardSelectionCommit({
                  blockId: block.id,
                  startOffset: rangeStart,
                  endOffset: rangeEnd,
                  selectedText: previewText,
                });
                setKeyboardOpen(false);
              }}
              className="ml-auto rounded-lg bg-[var(--accent-ink)] px-3 py-1 font-medium text-white hover:bg-zinc-800 disabled:opacity-40"
            >
              이 구절 선택
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
