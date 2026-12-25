/**
 * 4색 하이라이트(`YELLOW`, `GREEN`, `BLUE`, `PINK`)의 라벨, 스와치 색상, CSS 클래스 매핑 유틸리티 모듈.
 */

import type { HighlightColor } from "@/lib/api/types";

export interface HighlightColorOption {
  value: HighlightColor;
  label: string;
  meaning: string;
  shortcut: string;
  swatchHex: string;
  lineVar: string;
  markClass: string;
  bgVar: string;
}

export const HIGHLIGHT_COLOR_OPTIONS: readonly HighlightColorOption[] = [
  {
    value: "YELLOW",
    label: "노랑",
    meaning: "핵심 개념",
    shortcut: "1",
    swatchHex: "#eab308",
    lineVar: "var(--mark-yellow-line)",
    markClass: "insight-mark-yellow",
    bgVar: "var(--mark-yellow)",
  },
  {
    value: "GREEN",
    label: "초록",
    meaning: "근거·사례",
    shortcut: "2",
    swatchHex: "#10b981",
    lineVar: "var(--mark-green-line)",
    markClass: "insight-mark-green",
    bgVar: "var(--mark-green)",
  },
  {
    value: "BLUE",
    label: "보라",
    meaning: "질문·반론",
    shortcut: "3",
    swatchHex: "#a78bfa",
    lineVar: "var(--mark-blue-line)",
    markClass: "insight-mark-blue",
    bgVar: "var(--mark-blue)",
  },
  {
    value: "PINK",
    label: "분홍",
    meaning: "인상적 문장",
    shortcut: "4",
    swatchHex: "#ec4899",
    lineVar: "var(--mark-pink-line)",
    markClass: "insight-mark-pink",
    bgVar: "var(--mark-pink)",
  },
] as const;

const COLOR_MAP = new Map<HighlightColor, HighlightColorOption>(
  HIGHLIGHT_COLOR_OPTIONS.map((option) => [option.value, option]),
);

/**
 * 하이라이트 색상에 대응하는 {@code <mark>} 클래스명을 반환한다.
 */
export function getHighlightMarkClass(color: HighlightColor): string {
  return COLOR_MAP.get(color)?.markClass ?? "insight-mark-yellow";
}

/**
 * 하이라이트 색상에 대응하는 CSS 배경 변수 문자열을 반환한다.
 */
export function getHighlightBgVar(color: HighlightColor): string {
  return COLOR_MAP.get(color)?.bgVar ?? "var(--mark-yellow)";
}

/**
 * 하이라이트 색상에 대응하는 강조선 CSS 변수 문자열을 반환한다.
 */
export function getHighlightLineVar(color: HighlightColor): string {
  return COLOR_MAP.get(color)?.lineVar ?? "var(--mark-yellow-line)";
}
