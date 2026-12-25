"use client";

/**
 * Dots 데일리 교양 칼럼 원문을 붙여넣어 자동 구조화(제목·분야·블록·참고 자료) 후
 * 즉시 발행({@code POST /api/v1/admin/articles})하는 폼 컴포넌트.
 */

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ApiError, createCuratedArticle } from "@/lib/api/client";
import type { CreateCuratedArticleResponse } from "@/lib/api/types";
import { parseDotsColumnText, toCuratedArticleRequest } from "@/lib/editorial/dotsParser";

interface DotsImportFormProps {
  onPublished?: (created: CreateCuratedArticleResponse) => void;
}

export function DotsImportForm({ onPublished }: DotsImportFormProps) {
  const [rawText, setRawText] = useState("");
  const [titleOverride, setTitleOverride] = useState("");
  const [categoryOverride, setCategoryOverride] = useState("");
  const [publishDateOverride, setPublishDateOverride] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreateCuratedArticleResponse | null>(null);
  const inFlightRef = useRef(false);

  const parsed = useMemo(() => parseDotsColumnText(rawText), [rawText]);

  const effectiveTitle = titleOverride || parsed?.title || "";
  const effectiveCategory = categoryOverride || parsed?.defaultCategoryName || "";
  const effectiveDate = publishDateOverride || parsed?.publishDate || "";

  const handleRawChange = (next: string) => {
    setRawText(next);
    setError(null);
    setCreated(null);
    const nextParsed = parseDotsColumnText(next);
    if (nextParsed) {
      setTitleOverride(nextParsed.title);
      setCategoryOverride(nextParsed.defaultCategoryName);
      setPublishDateOverride(nextParsed.publishDate);
    }
  };

  const handlePublish = async () => {
    if (!parsed || inFlightRef.current) return;
    inFlightRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const payload = toCuratedArticleRequest(parsed, {
        title: effectiveTitle,
        defaultCategoryName: effectiveCategory,
        publishDate: effectiveDate,
        status: "PUBLISHED",
      });
      const result = await createCuratedArticle(payload);
      setCreated(result);
      setRawText("");
      setTitleOverride("");
      setCategoryOverride("");
      setPublishDateOverride("");
      onPublished?.(result);
    } catch (err) {
      if (err instanceof ApiError && err.code === "ARTICLE_PUBLISH_DATE_DUPLICATE") {
        setError("해당 발행일과 분야에 이미 등록된 글이 있습니다. 발행일이나 카테고리를 변경해 보세요.");
      } else {
        setError(err instanceof ApiError ? err.message : "데일리 칼럼을 등록하지 못했습니다.");
      }
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="dots-column-input" className="sr-only">
          Dots 데일리 칼럼 원문
        </label>
        <textarea
          id="dots-column-input"
          rows={7}
          value={rawText}
          onChange={(e) => handleRawChange(e.target.value)}
          placeholder={"Dots 데일리 칼럼을 그대로 붙여넣으세요.\n\n예)\n매일 읽는 교양 칼럼 · 12월 25일\n가격은 누가 결정하는 걸까?\n1. 심리학 | 앵커링 효과: ..."}
          className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 text-xs leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-brand)] focus:outline-none"
        />
      </div>

      {parsed ? (
        <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
            <span className="font-semibold text-[var(--accent-brand)]">자동 구조화 완료</span>
            <span>
              블록 {parsed.blocks.length}개 · 핵심 논점 {parsed.keyTakeaways.length}개 · 참고 자료{" "}
              {parsed.relatedResources.length}건
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="sm:col-span-3 space-y-1">
              <span className="text-[10.5px] text-[var(--ink-muted)]">제목</span>
              <input
                type="text"
                maxLength={200}
                value={effectiveTitle}
                onChange={(e) => setTitleOverride(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none"
              />
            </label>
            <label className="sm:col-span-2 space-y-1">
              <span className="text-[10.5px] text-[var(--ink-muted)]">카테고리</span>
              <input
                type="text"
                maxLength={50}
                value={effectiveCategory}
                onChange={(e) => setCategoryOverride(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10.5px] text-[var(--ink-muted)]">발행일</span>
              <input
                type="date"
                value={effectiveDate}
                onChange={(e) => setPublishDateOverride(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none"
              />
            </label>
          </div>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-[var(--ink-primary)]"
        >
          {error}
        </div>
      ) : null}

      {created ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-[var(--ink-primary)]"
        >
          <span className="truncate">발행됨: {created.title}</span>
          <Link
            href={`/articles/${created.id}`}
            className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1 font-medium text-white hover:bg-emerald-700"
          >
            바로 읽기
          </Link>
        </div>
      ) : null}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={!parsed || submitting || effectiveTitle.trim().length === 0}
          onClick={() => void handlePublish()}
          className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--ink-inverse)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-45"
        >
          {submitting ? "발행 중..." : "데일리 칼럼 발행"}
        </button>
      </div>
    </div>
  );
}
