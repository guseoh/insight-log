/**
 * 문단 원문과 UTF-16 오프셋 기반 하이라이트 목록을 렌더링 세그먼트로 분할하고,
 * 브라우저 Selection 및 키보드 범위 선택을 서로게이트 안전 UTF-16 오프셋으로 변환하는 유틸리티 모듈.
 */

import type { HighlightItem } from "@/lib/api/types";

/**
 * 문단 텍스트를 일반 구간과 형광펜 구간으로 나눈 렌더링 단위.
 */
export interface TextSegment {
  key: string;
  text: string;
  highlight: HighlightItem | null;
}

/**
 * 단일 문단 내 선택된 UTF-16 오프셋 범위와 원문 구절.
 */
export interface ParagraphSelection {
  blockId: string;
  startOffset: number;
  endOffset: number;
  selectedText: string;
}

/**
 * 문단 텍스트와 하이라이트 목록을 겹치지 않는 순서 세그먼트 배열로 분할한다.
 */
export function splitBlockSegments(
  contentText: string,
  highlights: HighlightItem[],
): TextSegment[] {
  if (highlights.length === 0) {
    return [{ key: "plain-0", text: contentText, highlight: null }];
  }

  const sorted = [...highlights].sort((a, b) => a.startOffset - b.startOffset);
  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const item of sorted) {
    const start = Math.max(cursor, Math.min(item.startOffset, contentText.length));
    const end = Math.max(start, Math.min(item.endOffset, contentText.length));
    if (start > cursor) {
      segments.push({
        key: `plain-${cursor}`,
        text: contentText.slice(cursor, start),
        highlight: null,
      });
    }
    if (end > start) {
      segments.push({
        key: `mark-${item.id}`,
        text: contentText.slice(start, end),
        highlight: item,
      });
    }
    cursor = Math.max(cursor, end);
  }

  if (cursor < contentText.length) {
    segments.push({
      key: `plain-${cursor}`,
      text: contentText.slice(cursor),
      highlight: null,
    });
  }

  return segments;
}

/**
 * UTF-16 서로게이트 쌍을 쪼개지 않도록 오프셋 경계를 한 코드 포인트 단위로 이동한다.
 */
export function stepUtf16Boundary(text: string, index: number, direction: -1 | 1): number {
  const clamped = Math.max(0, Math.min(text.length, index));
  if (direction === 1) {
    if (clamped >= text.length) return text.length;
    const code = text.charCodeAt(clamped);
    const isHigh = code >= 0xd800 && code <= 0xdbff;
    return isHigh && clamped + 1 < text.length ? clamped + 2 : clamped + 1;
  }
  if (clamped <= 0) return 0;
  const prevCode = text.charCodeAt(clamped - 1);
  const isLow = prevCode >= 0xdc00 && prevCode <= 0xdfff;
  return isLow && clamped - 2 >= 0 ? clamped - 2 : clamped - 1;
}

/**
 * 문단 루트 DOM 요소 안의 지정 노드·오프셋을 문단 기준 UTF-16 오프셋으로 계산한다.
 */
export function computeUtf16OffsetInContainer(
  container: HTMLElement,
  targetNode: Node,
  targetOffset: number,
): number | null {
  if (!container.contains(targetNode)) {
    return null;
  }
  const range = document.createRange();
  range.selectNodeContents(container);
  try {
    range.setEnd(targetNode, targetOffset);
  } catch {
    return null;
  }
  return range.toString().length;
}

/**
 * 현재 브라우저 Selection을 단일 문단 선택 결과로 변환한다.
 * 다문단 선택이면 {@code { multiBlock: true }}를 반환하고, 비어 있거나 공백뿐이면 {@code null}을 반환한다.
 */
export function resolveSingleBlockSelection(
  selection: Selection | null,
  blockElements: Map<string, HTMLElement>,
  blockTextById: Map<string, string>,
): { selection: ParagraphSelection } | { multiBlock: true } | null {
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return null;
  }
  const range = selection.getRangeAt(0);
  const startBlockId = findClosestBlockId(range.startContainer, blockElements);
  const endBlockId = findClosestBlockId(range.endContainer, blockElements);

  if (!startBlockId && !endBlockId) {
    return null;
  }
  if (!startBlockId || !endBlockId || startBlockId !== endBlockId) {
    return { multiBlock: true };
  }

  const container = blockElements.get(startBlockId);
  const contentText = blockTextById.get(startBlockId);
  if (!container || contentText === undefined) {
    return null;
  }

  const rawStart = computeUtf16OffsetInContainer(container, range.startContainer, range.startOffset);
  const rawEnd = computeUtf16OffsetInContainer(container, range.endContainer, range.endOffset);
  if (rawStart === null || rawEnd === null || rawEnd <= rawStart) {
    return null;
  }

  const rawSelected = contentText.slice(rawStart, rawEnd);
  if (rawSelected.trim().length === 0) {
    return null;
  }

  return {
    selection: {
      blockId: startBlockId,
      startOffset: rawStart,
      endOffset: rawEnd,
      selectedText: rawSelected,
    },
  };
}

function findClosestBlockId(node: Node, blockElements: Map<string, HTMLElement>): string | null {
  let current: Node | null = node;
  while (current) {
    if (current instanceof HTMLElement) {
      const id = current.dataset.blockId;
      if (id && blockElements.has(id)) {
        return id;
      }
    }
    current = current.parentNode;
  }
  return null;
}
