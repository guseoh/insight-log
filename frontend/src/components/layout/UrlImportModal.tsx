"use client";

/**
 * 사이드바 등 전역 진입점에서 외부 URL을 바로 서재로 가져오는 모달 컴포넌트.
 */

import { UrlImportForm } from "@/components/library/UrlImportForm";

interface UrlImportModalProps {
  open: boolean;
  onClose: () => void;
}

export function UrlImportModal({ open, onClose }: UrlImportModalProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-[14vh] backdrop-blur-[2px]"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="웹 글 URL 가져오기"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[560px] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-pop)]"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">URL 가져오기</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            닫기
          </button>
        </div>
        <UrlImportForm embedded onSuccess={() => undefined} />
      </div>
    </div>
  );
}
