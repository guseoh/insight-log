"use client";

/**
 * 단일 본문 문단 블록을 렌더링하며 UTF-16 오프셋을 손상시키지 않는 매끄러운 형광펜 마크를 표시하는 컴포넌트.
 * 주석 유무는 DOM 텍스트 노드 없이 CSS 밑줄({@code data-has-memo})로 표현한다.
 */

import type { ArticleBlock, HighlightItem } from "@/lib/api/types";
import { getHighlightMarkClass } from "@/lib/highlight/colors";
import { splitBlockSegments } from "@/lib/highlight/segments";

export type ReaderFontSize = "sm" | "md" | "lg";
export type ReaderFontFamily = "serif" | "sans";

const BODY_SIZE_CLASS: Record<ReaderFontSize, string> = {
  sm: "text-[15.5px] leading-[1.88]",
  md: "text-[17px] leading-[1.95]",
  lg: "text-[18.5px] leading-[1.98]",
};

interface BlockRendererProps {
  block: ArticleBlock;
  highlights: HighlightItem[];
  activeHighlightId: string | null;
  fontSize: ReaderFontSize;
  fontFamily: ReaderFontFamily;
  onSelectHighlight: (highlight: HighlightItem) => void;
  registerBlockRef: (blockId: string, element: HTMLElement | null) => void;
}

export function BlockRenderer({
  block,
  highlights,
  activeHighlightId,
  fontSize,
  fontFamily,
  onSelectHighlight,
  registerBlockRef,
}: BlockRendererProps) {
  const segments = splitBlockSegments(block.contentText, highlights);
  const proseFontClass = fontFamily === "serif" ? "font-serif" : "font-sans";

  const renderedContent = segments.map((segment) => {
    if (!segment.highlight) {
      return <span key={segment.key}>{segment.text}</span>;
    }
    const item = segment.highlight;
    const isActive = activeHighlightId === item.id;
    const hasMemo = Boolean(item.inlineMemo && item.inlineMemo.trim().length > 0);
    return (
      <mark
        key={segment.key}
        id={`highlight-${item.id}`}
        data-has-memo={hasMemo ? "true" : "false"}
        role="button"
        tabIndex={0}
        aria-label={`표시된 문장: ${item.selectedText}${hasMemo ? ", 주석 있음" : ""}`}
        onClick={(event) => {
          event.stopPropagation();
          onSelectHighlight(item);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelectHighlight(item);
          }
        }}
        className={`insight-mark ${getHighlightMarkClass(item.colorCode)} ${
          isActive ? "insight-mark-active" : ""
        }`}
      >
        {segment.text}
      </mark>
    );
  });

  if (block.blockType === "HEADING") {
    return (
      <div id={`block-${block.id}`} data-observe-block-id={block.id} className="scroll-mt-24 pt-7 pb-1">
        <h2
          ref={(el) => registerBlockRef(block.id, el)}
          data-block-id={block.id}
          className="text-[22px] font-bold leading-snug tracking-tight text-[var(--ink-primary)]"
        >
          {renderedContent}
        </h2>
      </div>
    );
  }

  if (block.blockType === "QUOTE") {
    return (
      <div id={`block-${block.id}`} data-observe-block-id={block.id} className="scroll-mt-24 my-4">
        <blockquote
          ref={(el) => registerBlockRef(block.id, el)}
          data-block-id={block.id}
          className={`${proseFontClass} border-l-[3px] border-[var(--accent-brand)] bg-[var(--bg-subtle)]/70 py-4 pl-5 pr-5 rounded-r-xl text-[17.5px] font-medium leading-[1.85] text-[var(--ink-primary)]`}
        >
          {renderedContent}
        </blockquote>
      </div>
    );
  }

  return (
    <div id={`block-${block.id}`} data-observe-block-id={block.id} className="scroll-mt-24">
      <p
        ref={(el) => registerBlockRef(block.id, el)}
        data-block-id={block.id}
        className={`${proseFontClass} ${BODY_SIZE_CLASS[fontSize]} tracking-[-0.005em] text-[var(--ink-primary)]/95`}
      >
        {renderedContent}
      </p>
    </div>
  );
}
