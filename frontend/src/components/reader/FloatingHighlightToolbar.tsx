"use client";

/**
 * 문단 내 텍스트 선택 위치 바로 위(또는 아래)에 표시되는 인라인 플로팅 하이라이트 툴바 컴포넌트.
 * 의미 기반 4색 원클릭 형광펜 저장(단축키 1~4), 메모 달기(M), 노트 바로 인용, 원문 복사 액션을 제공한다.
 */

import { useEffect, useState } from "react";
import type { HighlightColor } from "@/lib/api/types";
import { HIGHLIGHT_COLOR_OPTIONS } from "@/lib/highlight/colors";
import { CheckIcon, CopyIcon, MessageIcon } from "@/components/layout/Icons";

export interface FloatingAnchor {
  top: number;
  left: number;
  placement: "above" | "below";
}

interface FloatingHighlightToolbarProps {
  anchor: FloatingAnchor;
  selectedText: string;
  saving: boolean;
  errorMessage: string | null;
  onHighlight: (color: HighlightColor, openMemo: boolean, insertToNote?: boolean) => void;
  onDismiss: () => void;
}

export function FloatingHighlightToolbar({
  anchor,
  selectedText,
  saving,
  errorMessage,
  onHighlight,
  onDismiss,
}: FloatingHighlightToolbarProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (saving) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "Escape") {
        onDismiss();
        return;
      }
      const matched = HIGHLIGHT_COLOR_OPTIONS.find((opt) => opt.shortcut === event.key);
      if (matched) {
        event.preventDefault();
        onHighlight(matched.value, false, false);
        return;
      }
      if (event.key.toLowerCase() === "m") {
        event.preventDefault();
        onHighlight("YELLOW", true, false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onDismiss, onHighlight, saving]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      // 클립보드 권한 실패는 무시
    }
  };

  const styleTop =
    anchor.placement === "above" ? `${anchor.top - 54}px` : `${anchor.top + 10}px`;
  const clampedLeft = Math.max(185, Math.min(window.innerWidth - 185, anchor.left));

  return (
    <div
      role="toolbar"
      aria-label="선택 텍스트 하이라이트 도구"
      data-floating-toolbar="true"
      style={{ top: styleTop, left: `${clampedLeft}px`, transform: "translateX(-50%)" }}
      onMouseDown={(event) => event.preventDefault()}
      className="animate-pop-in fixed z-50 flex flex-col items-center gap-1.5"
    >
      <div className="flex items-center gap-1 rounded-full border border-zinc-700/80 bg-zinc-900/95 px-2.5 py-1.5 text-white shadow-[var(--shadow-pop)] backdrop-blur-md">
        <div className="flex items-center gap-1.5 pr-1.5" role="group" aria-label="형광펜 색상 선택">
          {HIGHLIGHT_COLOR_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              disabled={saving}
              title={`${option.label} · ${option.meaning} (단축키 ${option.shortcut})`}
              aria-label={`${option.label} (${option.meaning}) 형광펜 저장`}
              onClick={() => onHighlight(option.value, false, false)}
              style={{ backgroundColor: option.swatchHex }}
              className="h-5 w-5 rounded-full ring-1 ring-white/25 transition-transform hover:scale-125 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40"
            />
          ))}
        </div>

        <span className="h-4 w-px bg-white/15" aria-hidden="true" />

        <button
          type="button"
          disabled={saving}
          title="주석 달기 (단축키 M)"
          onClick={() => onHighlight("YELLOW", true, false)}
          className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-zinc-100 transition-colors hover:bg-white/12 disabled:opacity-40"
        >
          <MessageIcon className="h-3.5 w-3.5" />
          메모
        </button>

        <button
          type="button"
          disabled={saving}
          title="형광펜 저장 후 오른쪽 노트에 인용 삽입"
          onClick={() => onHighlight("YELLOW", false, true)}
          className="rounded-full px-2.5 py-1 text-xs font-medium text-amber-200 transition-colors hover:bg-white/12 disabled:opacity-40"
        >
          + 노트
        </button>

        <button
          type="button"
          title="구절 복사"
          onClick={() => void handleCopy()}
          className="flex items-center gap-1 rounded-full px-2 py-1 text-xs text-zinc-300 transition-colors hover:bg-white/12 hover:text-white"
        >
          {copied ? <CheckIcon className="h-3.5 w-3.5 text-emerald-400" /> : <CopyIcon className="h-3.5 w-3.5" />}
        </button>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="max-w-[300px] rounded-xl border border-rose-500/40 bg-zinc-900 px-3 py-1.5 text-center text-[11px] text-rose-200 shadow-[var(--shadow-md)]"
        >
          {errorMessage}
        </div>
      ) : null}
    </div>
  );
}
