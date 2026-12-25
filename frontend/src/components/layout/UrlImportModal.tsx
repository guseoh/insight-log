"use client";

/**
 * 전역 상단 바에서 외부 URL 본문 추출 또는 Dots 데일리 칼럼 붙여넣기를 수행하는 모달 컴포넌트.
 */

import { useState } from "react";
import { UrlImportForm } from "@/components/library/UrlImportForm";
import { DotsImportForm } from "@/components/library/DotsImportForm";

interface UrlImportModalProps {
  open: boolean;
  onClose: () => void;
}

export function UrlImportModal({ open, onClose }: UrlImportModalProps) {
  const [tab, setTab] = useState<"url" | "dots">("url");

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-3 pt-[10vh] backdrop-blur-[2px]"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="글 가져오기 및 데일리 칼럼 발행"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[600px] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-pop)]"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTab("url")}
              className={`rounded-md px-3 py-1 font-medium transition-colors ${
                tab === "url"
                  ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[var(--shadow-sm)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              }`}
            >
              URL 가져오기
            </button>
            <button
              type="button"
              onClick={() => setTab("dots")}
              className={`rounded-md px-3 py-1 font-medium transition-colors ${
                tab === "dots"
                  ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[var(--shadow-sm)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              }`}
            >
              Dots 칼럼 붙여넣기
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            닫기
          </button>
        </div>

        {tab === "url" ? (
          <UrlImportForm embedded onSuccess={() => undefined} />
        ) : (
          <DotsImportForm />
        )}
      </div>
    </div>
  );
}
