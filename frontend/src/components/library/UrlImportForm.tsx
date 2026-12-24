"use client";

/**
 * 관심 있는 외부 HTTP(S) URL 본문을 리더 글로 가져오는 공용 폼 컴포넌트.
 * 추출 실패({@code 422}/{@code 413}/{@code 504}) 시 입력 URL을 보존하고 재시도와 "링크만 저장" 폴백을 제공한다.
 */

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ApiError, importUrlLibraryEntry, saveLinkLibraryEntry } from "@/lib/api/client";
import type { CreateLibraryEntryResponse } from "@/lib/api/types";

const LINK_FALLBACK_CODES = new Set([
  "URL_EXTRACT_FAILED",
  "URL_FETCH_TIMEOUT",
  "URL_FETCH_TOO_LARGE",
]);

interface UrlImportFormProps {
  onSuccess?: (result: CreateLibraryEntryResponse) => void;
  title?: string;
}

export function UrlImportForm({ onSuccess, title = "웹 글 URL로 가져오기" }: UrlImportFormProps) {
  const [url, setUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [savingLink, setSavingLink] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [result, setResult] = useState<CreateLibraryEntryResponse | null>(null);

  const canOfferLinkFallback = error !== null && LINK_FALLBACK_CODES.has(error.code);

  const runImport = async () => {
    const trimmed = url.trim();
    if (!trimmed) return;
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
        err instanceof ApiError
          ? err
          : new ApiError(0, {
              code: "URL_EXTRACT_FAILED",
              message: "URL을 가져오지 못했습니다. 다시 시도하거나 링크만 저장할 수 있습니다.",
              details: {},
              retryable: true,
            }),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runImport();
  };

  const handleSaveLinkOnly = async () => {
    const trimmed = url.trim();
    if (!trimmed) return;
    setSavingLink(true);
    setError(null);
    try {
      const response = await saveLinkLibraryEntry(trimmed, linkTitle);
      setResult(response);
      setUrl("");
      setLinkTitle("");
      onSuccess?.(response);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err
          : new ApiError(0, {
              code: "UNKNOWN_ERROR",
              message: "링크를 저장하지 못했습니다.",
              details: {},
              retryable: true,
            }),
      );
    } finally {
      setSavingLink(false);
    }
  };

  return (
    <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-[var(--ink-primary)]">{title}</h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="url-import-input" className="sr-only">
          가져올 웹 글 URL
        </label>
        <input
          id="url-import-input"
          type="url"
          required
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://blog.naver.com/... 또는 기사 주소"
          className="min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3.5 py-2 text-sm text-[var(--ink-primary)] focus:border-zinc-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={submitting || savingLink || url.trim().length === 0}
          className="shrink-0 rounded-xl bg-[var(--accent-ink)] px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
        >
          {submitting ? "가져오는 중..." : "가져오기"}
        </button>
      </form>

      {error ? (
        <div
          role="alert"
          className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900"
        >
          <p>{error.message}</p>
          {canOfferLinkFallback ? (
            <div className="space-y-2">
              <label htmlFor="link-fallback-title" className="block font-medium">
                링크 카드 제목 (선택)
              </label>
              <input
                id="link-fallback-title"
                type="text"
                value={linkTitle}
                onChange={(event) => setLinkTitle(event.target.value)}
                placeholder="비워 두면 주소 기반으로 자동 생성됩니다"
                className="w-full rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs text-[var(--ink-primary)] focus:border-amber-500 focus:outline-none"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={submitting || savingLink}
                  onClick={() => void runImport()}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-medium text-amber-900 hover:bg-amber-100"
                >
                  다시 시도
                </button>
                <button
                  type="button"
                  disabled={submitting || savingLink}
                  onClick={() => void handleSaveLinkOnly()}
                  className="rounded-lg bg-amber-900 px-3 py-1.5 font-medium text-white hover:bg-amber-800 disabled:opacity-50"
                >
                  {savingLink ? "저장 중..." : "링크만 저장"}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {result ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900"
        >
          <span>
            {result.created
              ? result.entry.entryKind === "READER"
                ? `“${result.entry.title}” 글을 가져왔습니다.`
                : `“${result.entry.title}” 링크 카드를 저장했습니다.`
              : `이미 서재에 있는 항목입니다: “${result.entry.title}”`}
          </span>
          {result.entry.entryKind === "READER" && result.entry.articleId ? (
            <Link
              href={`/articles/${result.entry.articleId}`}
              className="rounded-lg bg-emerald-900 px-3 py-1 font-medium text-white hover:bg-emerald-800"
            >
              바로 읽기
            </Link>
          ) : (
            <Link
              href="/library"
              className="rounded-lg border border-emerald-300 bg-white px-3 py-1 font-medium text-emerald-900 hover:bg-emerald-100"
            >
              서재 보기
            </Link>
          )}
        </div>
      ) : null}
    </section>
  );
}
