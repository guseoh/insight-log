"use client";

/**
 * 리더 화면 본문 하단에 제공되는 선택적 아티클 마크다운 요약 에디터 섹션 컴포넌트.
 * 저장·삭제 실패 시 입력 중인 초안을 보존하고, 삭제 전 확인 절차를 제공한다.
 */

import { useEffect, useState } from "react";
import {
  ApiError,
  deleteArticleSummaryNote,
  fetchArticleSummaryNote,
  upsertArticleSummaryNote,
} from "@/lib/api/client";
import type { NoteItem } from "@/lib/api/types";

interface ArticleSummarySectionProps {
  articleId: string;
  articleTitle: string;
  onSummarySaved?: () => void;
}

export function ArticleSummarySection({
  articleId,
  articleTitle,
  onSummarySaved,
}: ArticleSummarySectionProps) {
  const [note, setNote] = useState<NoteItem | null>(null);
  const [titleDraft, setTitleDraft] = useState(articleTitle);
  const [contentDraft, setContentDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchArticleSummaryNote(articleId)
      .then((response) => {
        if (!cancelled) {
          setNote(response.note);
          if (response.note) {
            setTitleDraft(response.note.title);
            setContentDraft(response.note.contentMd);
          } else {
            setTitleDraft(articleTitle);
            setContentDraft("");
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMessage("요약 노트를 불러오지 못했습니다.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [articleId, articleTitle]);

  const handleSave = async () => {
    const trimmedContent = contentDraft.trim();
    if (!trimmedContent) {
      setErrorMessage("요약 내용을 입력해 주세요.");
      return;
    }
    setBusy(true);
    setErrorMessage(null);
    setSavedNotice(null);
    try {
      const saved = await upsertArticleSummaryNote(articleId, {
        title: titleDraft.trim() || articleTitle,
        contentMd: trimmedContent,
      });
      setNote(saved);
      setTitleDraft(saved.title);
      setContentDraft(saved.contentMd);
      setSavedNotice("요약 노트를 저장했습니다.");
      onSummarySaved?.();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : "요약 노트를 저장하지 못했습니다. 작성한 내용은 유지됩니다.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    setErrorMessage(null);
    setSavedNotice(null);
    try {
      await deleteArticleSummaryNote(articleId);
      setNote(null);
      setTitleDraft(articleTitle);
      setContentDraft("");
      setConfirmingDelete(false);
      setSavedNotice("요약 노트를 삭제했습니다.");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : "요약 노트를 삭제하지 못했습니다.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-labelledby="article-summary-heading"
      className="mt-10 space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="article-summary-heading"
          className="text-sm font-semibold text-[var(--ink-primary)]"
        >
          내 요약 노트 (선택 · Markdown)
        </h2>
        {note ? (
          <span className="text-xs text-[var(--ink-muted)]">저장됨 · {note.recordedDate}</span>
        ) : null}
      </div>

      {loading ? (
        <div className="h-24 animate-pulse rounded-xl bg-zinc-100" />
      ) : (
        <div className="space-y-3">
          <div>
            <label htmlFor="summary-title-input" className="sr-only">
              요약 제목
            </label>
            <input
              id="summary-title-input"
              type="text"
              maxLength={200}
              value={titleDraft}
              onChange={(event) => setTitleDraft(event.target.value)}
              placeholder="요약 제목 (비워 두면 글 제목 사용)"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-zinc-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="summary-content-input" className="sr-only">
              요약 본문
            </label>
            <textarea
              id="summary-content-input"
              rows={4}
              value={contentDraft}
              onChange={(event) => setContentDraft(event.target.value)}
              placeholder="글을 읽고 남은 핵심 생각이나 나만의 정리를 Markdown으로 남겨 보세요."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-paper)] p-3 text-sm leading-relaxed text-[var(--ink-primary)] focus:border-zinc-500 focus:outline-none"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-xs text-red-700">
              {errorMessage}
            </p>
          ) : null}
          {savedNotice ? (
            <p role="status" className="text-xs text-emerald-700">
              {savedNotice}
            </p>
          ) : null}

          {confirmingDelete ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50/70 px-3 py-2 text-xs text-red-900">
              <span>저장된 요약 노트를 삭제할까요?</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmingDelete(false)}
                  className="rounded-lg border border-red-200 bg-white px-2.5 py-1 hover:bg-red-50"
                >
                  취소
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDelete()}
                  className="rounded-lg bg-red-700 px-2.5 py-1 font-medium text-white hover:bg-red-800 disabled:opacity-50"
                >
                  삭제 확인
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {note ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmingDelete(true)}
                  className="rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-700 hover:bg-red-50 disabled:opacity-40"
                >
                  요약 삭제
                </button>
              ) : (
                <span className="text-xs text-[var(--ink-muted)]">필수는 아니며 원할 때만 작성합니다.</span>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSave()}
                className="rounded-lg bg-[var(--accent-ink)] px-4 py-1.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                {busy ? "저장 중..." : note ? "요약 수정" : "요약 저장"}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
