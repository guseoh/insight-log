"use client";

/**
 * 관심 있는 외부 HTTP(S) URL 본문을 리더 글로 가져오는 공용 폼 컴포넌트.
 * 추출 실패({@code 422}/{@code 413}/{@code 504}) 시 입력 URL을 보존하고 재시도와 "링크만 저장" 폴백을 제공한다.
 */

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { ApiError, importUrlLibraryEntry, saveLinkLibraryEntry, toApiError } from "@/lib/api/client";
import type { CreateLibraryEntryResponse } from "@/lib/api/types";

const LINK_FALLBACK_CODES = new Set([
  "URL_EXTRACT_FAILED",
  "URL_FETCH_TIMEOUT",
  "URL_FETCH_TOO_LARGE",
]);

interface UrlImportFormProps {
  onSuccess?: (result: CreateLibraryEntryResponse) => void;
  title?: string;
  embedded?: boolean;
}

export function UrlImportForm({
  onSuccess,
  title = "URL 가져오기",
  embedded = false,
}: UrlImportFormProps) {
  const [url, setUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [savingLink, setSavingLink] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [result, setResult] = useState<CreateLibraryEntryResponse | null>(null);
  const inFlightRef = useRef(false);

  const canOfferLinkFallback = error !== null && LINK_FALLBACK_CODES.has(error.code);

  const runImport = async () => {
    const trimmed = url.trim();
    if (!trimmed || inFlightRef.current) return;
    inFlightRef.current = true;
    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const response = await importUrlLibraryEntry(trimmed);
      setResult(response);
      setUrl("");
      setLinkTitle("");
      onSuccess?.(response);
    } catch (err) {
      setError(
        toApiError(
          err,
          "URL을 가져오지 못했습니다. 다시 시도하거나 링크만 저장할 수 있습니다.",
          "URL_EXTRACT_FAILED",
        ),
      );
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runImport();
  };

  const handleSaveLinkOnly = async () => {
    const trimmed = url.trim();
    if (!trimmed || inFlightRef.current) return;
    inFlightRef.current = true;
    setSavingLink(true);
    setError(null);
    try {
      const response = await saveLinkLibraryEntry(trimmed, linkTitle);
      setResult(response);
      setUrl("");
      setLinkTitle("");
      onSuccess?.(response);
    } catch (err) {
      setError(toApiError(err, "링크를 저장하지 못했습니다."));
    } finally {
      inFlightRef.current = false;
      setSavingLink(false);
    }
  };

  return (
    <section
      className={
        embedded
          ? "space-y-3"
          : "space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-sm)]"
      }
    >
      {!embedded ? (
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
          {title}
        </h2>
      ) : null}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <label htmlFor={embedded ? "url-import-modal-input" : "url-import-input"} className="sr-only">
          가져올 웹 글 URL
        </label>
        <input
          id={embedded ? "url-import-modal-input" : "url-import-input"}
          type="url"
          required
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://blog.naver.com/... 또는 아티클 URL"
          className="min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3.5 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--border-strong)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={submitting || savingLink || url.trim().length === 0}
          className="shrink-0 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-[var(--ink-inverse)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
        >
          {submitting ? "추출 중..." : "가져오기"}
        </button>
      </form>

      {error ? (
        <div
          role="alert"
          className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-[var(--ink-primary)]"
        >
          <p>{error.message}</p>
          {canOfferLinkFallback ? (
            <div className="space-y-2">
              <label htmlFor="link-fallback-title" className="block font-medium text-[var(--ink-secondary)]">
                링크 카드 제목 (선택)
              </label>
              <input
                id="link-fallback-title"
                type="text"
                value={linkTitle}
                onChange={(event) => setLinkTitle(event.target.value)}
                placeholder="비워 두면 주소 기반 자동 생성"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={submitting || savingLink}
                  onClick={() => void runImport()}
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  다시 시도
                </button>
                <button
                  type="button"
                  disabled={submitting || savingLink}
                  onClick={() => void handleSaveLinkOnly()}
                  className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                >
                  {savingLink ? "저장 중..." : "링크만 저장"}
                </button>
              </div>
            </div>
          ) : error.retryable ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={submitting || savingLink}
                onClick={() => void runImport()}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
              >
                다시 시도
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {result ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-[var(--ink-primary)]"
        >
          <span className="truncate">
            {result.created
              ? `저장됨: ${result.entry.title}`
              : `이미 저장됨: ${result.entry.title}`}
          </span>
          {result.entry.entryKind === "READER" && result.entry.articleId ? (
            <Link
              href={`/articles/${result.entry.articleId}`}
              className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1 font-medium text-white hover:bg-emerald-700"
            >
              열기
            </Link>
          ) : (
            <Link
              href="/library"
              className="shrink-0 rounded-lg border border-emerald-500/40 px-3 py-1 font-medium hover:bg-emerald-500/10"
            >
              서재
            </Link>
          )}
        </div>
      ) : null}
    </section>
  );
}
