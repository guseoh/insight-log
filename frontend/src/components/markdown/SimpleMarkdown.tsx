/**
 * 외부 라이브러리 없이 제목·목록·인용·굵은 글씨·인라인 코드·안전한 링크를 렌더링하는
 * XSS 안전 경량 Markdown 뷰어 컴포넌트.
 */

import type { ReactNode } from "react";

interface SimpleMarkdownProps {
  content: string;
  className?: string;
}

function renderInline(text: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const raw = match[0];
    if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push(
        <strong key={`b-${key++}`} className="font-semibold text-[var(--ink-primary)]">
          {raw.slice(2, -2)}
        </strong>,
      );
    } else if (raw.startsWith("`") && raw.endsWith("`")) {
      tokens.push(
        <code
          key={`c-${key++}`}
          className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[0.88em] text-[var(--ink-primary)]"
        >
          {raw.slice(1, -1)}
        </code>,
      );
    } else {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(raw);
      if (linkMatch) {
        tokens.push(
          <a
            key={`a-${key++}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--accent-brand)] underline underline-offset-2 hover:opacity-80"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        tokens.push(raw);
      }
    }
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

export function SimpleMarkdown({ content, className = "" }: SimpleMarkdownProps) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];
  let blockKey = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${blockKey++}`} className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-[var(--ink-secondary)]">
        {listItems.map((item, idx) => (
          <li key={`li-${idx}`}>{renderInline(item)}</li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed === "") {
      flushList();
      continue;
    }
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      listItems.push(trimmed.slice(2));
      continue;
    }
    flushList();

    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h4 key={`h4-${blockKey++}`} className="pt-2 text-sm font-semibold text-[var(--ink-primary)]">
          {renderInline(trimmed.slice(4))}
        </h4>,
      );
    } else if (trimmed.startsWith("## ")) {
      blocks.push(
        <h3 key={`h3-${blockKey++}`} className="pt-2 text-[15px] font-semibold text-[var(--ink-primary)]">
          {renderInline(trimmed.slice(3))}
        </h3>,
      );
    } else if (trimmed.startsWith("# ")) {
      blocks.push(
        <h2 key={`h2-${blockKey++}`} className="pt-1 text-base font-bold text-[var(--ink-primary)]">
          {renderInline(trimmed.slice(2))}
        </h2>,
      );
    } else if (trimmed.startsWith("> ")) {
      blocks.push(
        <blockquote
          key={`q-${blockKey++}`}
          className="border-l-2 border-[var(--border-strong)] pl-3 text-sm italic leading-relaxed text-[var(--ink-secondary)]"
        >
          {renderInline(trimmed.slice(2))}
        </blockquote>,
      );
    } else {
      blocks.push(
        <p key={`p-${blockKey++}`} className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          {renderInline(trimmed)}
        </p>,
      );
    }
  }
  flushList();

  return <div className={`space-y-2.5 ${className}`}>{blocks}</div>;
}
