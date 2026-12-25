"use client";

/**
 * 리더 본문 스크롤 중 화면에 보이는 대표 문단을 감지해
 * 1.5초 디바운스로 마지막 읽기 위치를 서버에 자동 저장하는 커스텀 훅.
 */

import { useEffect, useRef, type MutableRefObject } from "react";
import { updateReadingPosition } from "@/lib/api/client";

const READING_POSITION_DEBOUNCE_MS = 1500;

export function useReadingPositionSync(
  articleId: string,
  enabled: boolean,
  lastSavedBlockIdRef: MutableRefObject<string | null>,
): void {
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const blockId = (visible.target as HTMLElement).dataset.observeBlockId;
        if (!blockId || blockId === lastSavedBlockIdRef.current) return;

        if (debounceRef.current !== null) {
          window.clearTimeout(debounceRef.current);
        }
        debounceRef.current = window.setTimeout(() => {
          void updateReadingPosition(articleId, blockId)
            .then(() => {
              lastSavedBlockIdRef.current = blockId;
            })
            .catch(() => {
              // 읽기 위치 저장 실패는 읽기 흐름을 방해하지 않는다.
            });
        }, READING_POSITION_DEBOUNCE_MS);
      },
      { threshold: [0.5], rootMargin: "-15% 0px -35% 0px" },
    );

    const nodes = document.querySelectorAll<HTMLElement>("[data-observe-block-id]");
    nodes.forEach((node) => observer.observe(node));

    return () => {
      observer.disconnect();
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, [articleId, enabled, lastSavedBlockIdRef]);
}
