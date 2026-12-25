/**
 * 4색 하이라이트(`YELLOW`, `GREEN`, `BLUE`, `PINK`)의 라벨, 스와치 색상, CSS 클래스 매핑 유틸리티 모듈.
 */

import type { HighlightColor } from "@/lib/api/types";

export interface HighlightColorOption {
  value: HighlightColor;
  label: string;
  swatchHex: string;
  markClass: string;
  bgVar: string;
}

export const HIGHLIGHT_COLOR_OPTIONS: readonly HighlightColorOption[] = [
  {
    value: "YELLOW",
    label: "노랑",
    swatchHex: "#fde047",
    markClass: "insight-mark-yellow",
    bgVar: "var(--mark-yellow)",
  },
  {
    value: "GREEN",
    label: "초록",
    swatchHex: "#86efac",
    markClass: "insight-mark-green",
    bgVar: "var(--mark-green)",
  },
  {
    value: "BLUE",
    label: "파랑",
    swatchHex: "#93c5fd",
    markClass: "insight-mark-blue",
    bgVar: "var(--mark-blue)",
  },
  {
    value: "PINK",
    label: "분홍",
    swatchHex: "#f9a8d4",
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
