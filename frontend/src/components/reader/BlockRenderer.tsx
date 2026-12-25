"use client";

/**
 * 단일 본문 문단 블록을 높은 가독성으로 렌더링하며,
 * UTF-16 오프셋을 손상시키지 않는 매끄러운 형광펜 마크를 표시하는 컴포넌트.
 * {@code whitespace-pre-line}으로 문단 내 단락 줄바꿈을 보존하고, 주석 유무는 DOM 텍스트 노드 없이 CSS 밑줄로 표시한다.
 */

import type { ArticleBlock, HighlightItem } from "@/lib/api/types";
import { getHighlightMarkClass } from "@/lib/highlight/colors";
import { splitBlockSegments } from "@/lib/highlight/segments";

export type ReaderFontSize = "sm" | "md" | "lg";
export type ReaderFontFamily = "sans" | "serif";

const BODY_SIZE_CLASS: Record<ReaderFontSize, string> = {
  sm: "text-[15px] leading-[1.82]",
  md: "text-[16.5px] leading-[1.88]",
  lg: "text-[18px] leading-[1.92]",
};

interface BlockRendererProps {
  block: ArticleBlock;
  headingIndex?: number;
  highlights: HighlightItem[];
  activeHighlightId: string | null;
  fontSize: ReaderFontSize;
  fontFamily: ReaderFontFamily;
  onSelectHighlight: (highlight: HighlightItem, element?: HTMLElement | null) => void;
  registerBlockRef: (blockId: string, element: HTMLElement | null) => void;
}

export function BlockRenderer({
  block,
  headingIndex,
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
          onSelectHighlight(item, event.currentTarget);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelectHighlight(item, event.currentTarget);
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
      <div
        id={`block-${block.id}`}
        data-observe-block-id={block.id}
        className={`scroll-mt-20 ${headingIndex && headingIndex > 1 ? "mt-10 border-t border-[var(--border-subtle)] pt-8" : "pt-2"}`}
      >
        {headingIndex ? (
          <span className="mb-1.5 block text-[11px] font-bold tracking-widest text-[var(--accent-brand)]">
            SECTION {String(headingIndex).padStart(2, "0")}
          </span>
        ) : null}
        <h2
          ref={(el) => registerBlockRef(block.id, el)}
          data-block-id={block.id}
          className="text-[20px] font-bold leading-snug tracking-[-0.015em] text-[var(--ink-primary)]"
        >
          {renderedContent}
        </h2>
      </div>
    );
  }

  if (block.blockType === "IMAGE") {
    const mdMatch = block.contentText.match(/^!\[([^\]]*)\]\((https?:\/\/[^)]+)\)$/);
    const src = mdMatch ? mdMatch[2] : block.contentText;
    const caption = mdMatch ? mdMatch[1].trim() : "";
    return (
      <figure
        id={`block-${block.id}`}
        data-observe-block-id={block.id}
        data-visual-block="true"
        className="scroll-mt-20 my-6 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 shadow-[var(--shadow-sm)]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={caption || "본문 삽화"}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="max-h-[480px] w-full object-contain bg-[var(--bg-app)]"
        />
        {caption ? (
          <figcaption className="border-t border-[var(--border-subtle)] px-4 py-2.5 text-center text-xs leading-relaxed text-[var(--ink-muted)]">
            {caption}
          </figcaption>
        ) : null}
      </figure>
    );
  }

  if (block.blockType === "QUOTE") {
    return (
      <div id={`block-${block.id}`} data-observe-block-id={block.id} className="scroll-mt-20 my-6">
        <blockquote
          ref={(el) => registerBlockRef(block.id, el)}
          data-block-id={block.id}
          className={`${proseFontClass} whitespace-pre-line rounded-r-xl border-l-[3px] border-[var(--accent-brand)] bg-[var(--bg-subtle)]/75 py-4 pl-5 pr-5 text-[16px] font-medium leading-[1.82] text-[var(--ink-primary)]`}
        >
          {renderedContent}
        </blockquote>
      </div>
    );
  }

  return (
    <div id={`block-${block.id}`} data-observe-block-id={block.id} className="scroll-mt-20">
      <p
        ref={(el) => registerBlockRef(block.id, el)}
        data-block-id={block.id}
        className={`${proseFontClass} ${BODY_SIZE_CLASS[fontSize]} whitespace-pre-line tracking-[-0.01em] text-[var(--ink-prose)]`}
      >
        {renderedContent}
      </p>
    </div>
  );
}
