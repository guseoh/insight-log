"use client";

/**
 * 리더 본문 스크롤 중 화면에 보이는 대표 문단을 감지해
 * 1.5초 디바운스로 마지막 읽기 위치를 서버에 자동 저장하는 커스텀 훅.
 */

import { useEffect, type RefObject, type MutableRefObject } from "react";
import { updateReadingPosition } from "@/lib/api/client";

const READING_POSITION_DEBOUNCE_MS = 1500;

export function useReadingPositionSync(
  articleId: string,
  enabled: boolean,
  lastSavedBlockIdRef: MutableRefObject<string | null>,
  container: RefObject<HTMLDivElement | null>,
): void {
  useEffect(() => {
    const root = container.current;
    if (!enabled || !root) return;
    let timer: number | undefined;
    let pending: string | undefined;
    let disposed = false;
    const flush = () => {
      window.clearTimeout(timer);
      const id = pending;
      if (!id || id === lastSavedBlockIdRef.current) return;
      pending = undefined;
      void updateReadingPosition(articleId, id).then(() => {
        if (!disposed) lastSavedBlockIdRef.current = id;
      }).catch(() => {
        if (!disposed && !pending) pending = id;
      });
    };
    const blocks = Array.from(root.querySelectorAll<HTMLElement>("[data-observe-block-id]"));
    const track = () => {
      const line = root.getBoundingClientRect().top + root.clientHeight * 0.3;
      const block = blocks.find(node => node.getBoundingClientRect().bottom >= line) ?? blocks.at(-1);
      pending = block?.dataset.observeBlockId;
      window.clearTimeout(timer);
      timer = window.setTimeout(flush, READING_POSITION_DEBOUNCE_MS);
    };
    root.addEventListener("scroll", track);
    window.addEventListener("pagehide", flush);
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      disposed = true;
      root.removeEventListener("scroll", track);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", flush);
      flush();
    };
  }, [articleId, enabled, lastSavedBlockIdRef, container]);
}
