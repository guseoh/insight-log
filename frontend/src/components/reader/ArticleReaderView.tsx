"use client";

/**
 * 아티클 리더 화면 클라이언트 뷰 컴포넌트.
 * 680px 단열 본문 렌더링, 단일 문단 드래그·키보드 구절 선택, UUID {@code clientKey} 멱등 저장,
 * {@code If-Match} 기반 주석 편집/충돌 복구, 읽기 위치 자동 저장·복원을 오케스트레이션한다.
 */

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ApiError,
  createHighlight,
  createSeedLibraryEntry,
  deleteHighlight,
  fetchArticleDetail,
  updateHighlightMemo,
  updateReadingPosition,
} from "@/lib/api/client";
import type { ArticleDetailResponse, HighlightItem } from "@/lib/api/types";
import {
  resolveSingleBlockSelection,
  type ParagraphSelection,
} from "@/lib/highlight/segments";
import { BlockRenderer } from "./BlockRenderer";
import { HighlightActionBar } from "./HighlightActionBar";
import { HighlightMemoPanel } from "./HighlightMemoPanel";
import { RelatedResourcesSection } from "./RelatedResourcesSection";

const READING_POSITION_DEBOUNCE_MS = 1500;

export function ArticleReaderView() {
  const params = useParams<{ articleId: string }>();
  const searchParams = useSearchParams();
  const articleId = params.articleId;
  const targetHighlightId = searchParams.get("highlightId");
  const fallbackQuote = searchParams.get("quote");

  const [detail, setDetail] = useState<ArticleDetailResponse | null>(null);
  const [highlights, setHighlights] = useState<HighlightItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiError | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [pendingSelection, setPendingSelection] = useState<ParagraphSelection | null>(null);
  const [pendingClientKey, setPendingClientKey] = useState<string | null>(null);
  const [savingHighlight, setSavingHighlight] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);
  const [memoBusy, setMemoBusy] = useState(false);
  const [memoError, setMemoError] = useState<string | null>(null);
  const [versionConflict, setVersionConflict] = useState(false);
  const [savingToLibrary, setSavingToLibrary] = useState(false);

  const blockElementsRef = useRef<Map<string, HTMLElement>>(new Map());
  const blockTextByIdRef = useRef<Map<string, string>>(new Map());
  const blockOrderByIdRef = useRef<Map<string, number>>(new Map());
  const lastSavedBlockIdRef = useRef<string | null>(null);
  const readingDebounceRef = useRef<number | null>(null);

  const applyArticleResponse = useCallback(
    (response: ArticleDetailResponse, scrollToInitialTarget: boolean) => {
      setDetail(response);
      setHighlights(response.highlights);
      lastSavedBlockIdRef.current = response.readingState?.lastBlockId ?? null;

      const textMap = new Map<string, string>();
      const orderMap = new Map<string, number>();
      for (const block of response.blocks) {
        textMap.set(block.id, block.contentText);
        orderMap.set(block.id, block.blockOrder);
      }
      blockTextByIdRef.current = textMap;
      blockOrderByIdRef.current = orderMap;

      if (!scrollToInitialTarget) {
        return;
      }

      if (targetHighlightId) {
        const matched = response.highlights.find((h) => h.id === targetHighlightId);
        if (!matched) {
          setNotice(
            fallbackQuote
              ? `요청한 표시 문장(“${fallbackQuote}”)을 본문에서 찾지 못했습니다. 이미 삭제되었거나 위치가 변경되었을 수 있습니다.`
              : "요청한 표시 문장을 본문에서 찾지 못했습니다. 이미 삭제되었거나 위치가 변경되었을 수 있습니다.",
          );
          return;
        }
        setActiveHighlightId(matched.id);
        window.requestAnimationFrame(() => {
          document.getElementById(`highlight-${matched.id}`)?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        });
        return;
      }

      const lastBlockId = response.readingState?.lastBlockId;
      if (lastBlockId) {
        window.requestAnimationFrame(() => {
          document.getElementById(`block-${lastBlockId}`)?.scrollIntoView({
            behavior: "auto",
            block: "center",
          });
        });
      }
    },
    [fallbackQuote, targetHighlightId],
  );

  const reloadArticle = useCallback(
    async (preserveNotice = false, scrollToInitialTarget = true) => {
      setLoading(true);
      setLoadError(null);
      if (!preserveNotice) {
        setNotice(null);
      }
      try {
        const response = await fetchArticleDetail(articleId);
        applyArticleResponse(response, scrollToInitialTarget);
      } catch (err) {
        setLoadError(
          err instanceof ApiError
            ? err
            : new ApiError(0, {
                code: "UNKNOWN_ERROR",
                message: "아티클을 불러오지 못했습니다.",
                details: {},
                retryable: true,
              }),
        );
      } finally {
        setLoading(false);
      }
    },
    [applyArticleResponse, articleId],
  );

  useEffect(() => {
    let cancelled = false;
    fetchArticleDetail(articleId)
      .then((response) => {
        if (!cancelled) {
          setLoadError(null);
          applyArticleResponse(response, true);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(
            err instanceof ApiError
              ? err
              : new ApiError(0, {
                  code: "UNKNOWN_ERROR",
                  message: "아티클을 불러오지 못했습니다.",
                  details: {},
                  retryable: true,
                }),
          );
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
  }, [applyArticleResponse, articleId]);

  const sortHighlights = useCallback((items: HighlightItem[]) => {
    const orderMap = blockOrderByIdRef.current;
    return [...items].sort((a, b) => {
      const orderA = orderMap.get(a.blockId) ?? Number.MAX_SAFE_INTEGER;
      const orderB = orderMap.get(b.blockId) ?? Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return a.startOffset - b.startOffset;
    });
  }, []);

  const registerBlockRef = useCallback((blockId: string, element: HTMLElement | null) => {
    if (element) {
      blockElementsRef.current.set(blockId, element);
    } else {
      blockElementsRef.current.delete(blockId);
    }
  }, []);

  // 스크롤 기반 읽기 위치 자동 저장 (IntersectionObserver + 1.5초 디바운스)
  useEffect(() => {
    if (!detail) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const blockId = (visible.target as HTMLElement).dataset.observeBlockId;
        if (!blockId || blockId === lastSavedBlockIdRef.current) return;

        if (readingDebounceRef.current !== null) {
          window.clearTimeout(readingDebounceRef.current);
        }
        readingDebounceRef.current = window.setTimeout(() => {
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
      if (readingDebounceRef.current !== null) {
        window.clearTimeout(readingDebounceRef.current);
      }
    };
  }, [articleId, detail]);

  const highlightsByBlockId = useMemo(() => {
    const grouped = new Map<string, HighlightItem[]>();
    for (const item of highlights) {
      const list = grouped.get(item.blockId) ?? [];
      list.push(item);
      grouped.set(item.blockId, list);
    }
    return grouped;
  }, [highlights]);

  const activeHighlight = useMemo(
    () => highlights.find((item) => item.id === activeHighlightId) ?? null,
    [activeHighlightId, highlights],
  );

  const beginSelection = useCallback((selection: ParagraphSelection) => {
    setActiveHighlightId(null);
    setMemoError(null);
    setVersionConflict(false);
    setCreateError(null);
    setNotice(null);
    setPendingSelection(selection);
    setPendingClientKey(crypto.randomUUID());
  }, []);

  const handleMouseUp = useCallback(() => {
    const result = resolveSingleBlockSelection(
      window.getSelection(),
      blockElementsRef.current,
      blockTextByIdRef.current,
    );
    if (!result) return;
    if ("multiBlock" in result) {
      setNotice("MVP에서는 한 문단 안에서만 표시할 수 있습니다. 문단별로 선택해 주세요.");
      return;
    }
    beginSelection(result.selection);
  }, [beginSelection]);

  const handleSaveHighlight = async () => {
    if (!pendingSelection || !pendingClientKey) return;
    setSavingHighlight(true);
    setCreateError(null);
    try {
      const created = await createHighlight(articleId, {
        blockId: pendingSelection.blockId,
        clientKey: pendingClientKey,
        startOffset: pendingSelection.startOffset,
        endOffset: pendingSelection.endOffset,
        selectedText: pendingSelection.selectedText,
        inlineMemo: null,
      });
      setHighlights((prev) => {
        const filtered = prev.filter((item) => item.id !== created.id);
        return sortHighlights([...filtered, created]);
      });
      window.getSelection()?.removeAllRanges();
      setPendingSelection(null);
      setPendingClientKey(null);
      setActiveHighlightId(created.id);
      setMemoError(null);
      setVersionConflict(false);
    } catch (err) {
      setCreateError(
        err instanceof ApiError
          ? err.message
          : "하이라이트를 저장하지 못했습니다. 다시 시도해 주세요.",
      );
    } finally {
      setSavingHighlight(false);
    }
  };

  const handleSaveMemo = async (rawMemo: string) => {
    if (!activeHighlight) return;
    setMemoBusy(true);
    setMemoError(null);
    setVersionConflict(false);
    const normalized = rawMemo.trim().length === 0 ? null : rawMemo.trim();
    try {
      const updated = await updateHighlightMemo(activeHighlight.id, activeHighlight.version, normalized);
      setHighlights((prev) =>
        sortHighlights(prev.map((item) => (item.id === updated.id ? updated : item))),
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setMemoError(err.message);
        setVersionConflict(err.status === 412);
      } else {
        setMemoError("주석을 저장하지 못했습니다. 입력 내용은 유지됩니다.");
      }
    } finally {
      setMemoBusy(false);
    }
  };

  const handleRemoveMemoOnly = async () => {
    if (!activeHighlight) return;
    setMemoBusy(true);
    setMemoError(null);
    setVersionConflict(false);
    try {
      const updated = await updateHighlightMemo(activeHighlight.id, activeHighlight.version, null);
      setHighlights((prev) =>
        sortHighlights(prev.map((item) => (item.id === updated.id ? updated : item))),
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setMemoError(err.message);
        setVersionConflict(err.status === 412);
      } else {
        setMemoError("주석을 제거하지 못했습니다.");
      }
    } finally {
      setMemoBusy(false);
    }
  };

  const handleDeleteHighlight = async () => {
    if (!activeHighlight) return;
    setMemoBusy(true);
    setMemoError(null);
    setVersionConflict(false);
    try {
      await deleteHighlight(activeHighlight.id, activeHighlight.version);
      setHighlights((prev) => prev.filter((item) => item.id !== activeHighlight.id));
      setActiveHighlightId(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setMemoError(err.message);
        setVersionConflict(err.status === 412);
      } else {
        setMemoError("표시를 삭제하지 못했습니다.");
      }
    } finally {
      setMemoBusy(false);
    }
  };

  const handleReloadLatestHighlight = async () => {
    const keepId = activeHighlightId;
    await reloadArticle(true, false);
    setMemoError(null);
    setVersionConflict(false);
    if (keepId) {
      setActiveHighlightId(keepId);
    }
  };

  const handleAddToLibrary = async () => {
    if (!detail || detail.libraryEntry || savingToLibrary) return;
    setSavingToLibrary(true);
    setNotice(null);
    try {
      const response = await createSeedLibraryEntry(articleId);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              libraryEntry: {
                id: response.entry.entryId,
                entryKind: response.entry.entryKind,
                sourceUrl: response.entry.sourceUrl,
                sourceAuthor: response.entry.sourceAuthor,
                sourcePublishedAt: response.entry.sourcePublishedAt,
                lastActivityAt: response.entry.lastActivityAt,
              },
            }
          : prev,
      );
      setNotice("내 서재에 담았습니다.");
    } catch (err) {
      setNotice(
        err instanceof ApiError ? err.message : "서재에 담지 못했습니다. 잠시 후 다시 시도해 주세요.",
      );
    } finally {
      setSavingToLibrary(false);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-[680px] space-y-5 px-4 py-10 sm:px-6">
        <div className="h-8 w-3/4 animate-pulse rounded bg-zinc-200/70" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-zinc-200/60" />
        <div className="space-y-3 pt-6">
          <div className="h-24 animate-pulse rounded bg-zinc-200/50" />
          <div className="h-24 animate-pulse rounded bg-zinc-200/50" />
        </div>
      </main>
    );
  }

  if (loadError || !detail) {
    return (
      <main className="mx-auto max-w-[680px] px-4 py-12 sm:px-6">
        <section
          role="alert"
          className="space-y-4 rounded-2xl border border-red-200 bg-red-50/70 p-6"
        >
          <h1 className="text-lg font-semibold text-red-900">아티클을 열 수 없습니다</h1>
          <p className="text-sm text-red-800">{loadError?.message ?? "존재하지 않는 글입니다."}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void reloadArticle()}
              className="rounded-lg bg-red-900 px-4 py-2 text-sm font-medium text-white hover:bg-red-800"
            >
              다시 시도
            </button>
            <Link
              href="/"
              className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm text-red-900 hover:bg-red-50"
            >
              홈으로 돌아가기
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[680px] px-4 pb-44 pt-8 sm:px-6 sm:pt-10">
      <article>
        <header className="space-y-3 border-b border-[var(--border-subtle)] pb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-medium text-zinc-700">
                {detail.article.defaultCategoryName}
              </span>
              <span>약 {detail.article.estimatedReadMinutes}분 읽기</span>
              {detail.article.publishDate ? <span>· {detail.article.publishDate}</span> : null}
            </div>
            {detail.libraryEntry ? (
              <Link
                href="/library"
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1 font-medium text-[var(--ink-secondary)] hover:border-zinc-400 hover:text-[var(--ink-primary)]"
              >
                서재에 담김
              </Link>
            ) : (
              <button
                type="button"
                disabled={savingToLibrary}
                onClick={() => void handleAddToLibrary()}
                className="rounded-full border border-zinc-800 bg-[var(--accent-ink)] px-3 py-1 font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                {savingToLibrary ? "담는 중..." : "서재에 담기"}
              </button>
            )}
          </div>
          <h1 className="text-2xl font-bold leading-snug tracking-tight text-[var(--ink-primary)] sm:text-3xl">
            {detail.article.title}
          </h1>
          {detail.article.subtitle ? (
            <p className="text-base leading-relaxed text-[var(--ink-secondary)]">
              {detail.article.subtitle}
            </p>
          ) : null}
          {detail.libraryEntry?.sourceUrl ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)]">
              {detail.libraryEntry.sourceAuthor ? <span>{detail.libraryEntry.sourceAuthor}</span> : null}
              {detail.libraryEntry.sourcePublishedAt ? (
                <span>{detail.libraryEntry.sourcePublishedAt}</span>
              ) : null}
              <a
                href={detail.libraryEntry.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-zinc-300 underline-offset-4 hover:text-[var(--ink-primary)] hover:decoration-zinc-700"
              >
                원문 보기 ↗
              </a>
            </div>
          ) : null}
          <p className="pt-1 text-xs text-[var(--ink-muted)]">
            문단 안에서 텍스트를 드래그하거나 문단 오른쪽의 “키보드로 구절 선택”으로 형광펜과 주석을 남길 수 있습니다.
          </p>
        </header>

        {notice ? (
          <div
            role="status"
            className="mt-6 flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <p>{notice}</p>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="shrink-0 text-xs underline underline-offset-2"
            >
              닫기
            </button>
          </div>
        ) : null}

        <div onMouseUp={handleMouseUp} className="mt-8 space-y-6">
          {detail.blocks.map((block) => (
            <BlockRenderer
              key={block.id}
              block={block}
              highlights={highlightsByBlockId.get(block.id) ?? []}
              activeHighlightId={activeHighlightId}
              registerBlockRef={registerBlockRef}
              onSelectHighlight={(item) => {
                setPendingSelection(null);
                setPendingClientKey(null);
                setCreateError(null);
                setMemoError(null);
                setVersionConflict(false);
                setActiveHighlightId(item.id);
              }}
              onKeyboardSelectionCommit={beginSelection}
            />
          ))}
        </div>

        <RelatedResourcesSection
          relatedResources={detail.article.relatedResources}
          keyTakeaways={detail.article.keyTakeaways}
          reflectionPrompts={detail.article.reflectionPrompts}
        />
      </article>

      {pendingSelection ? (
        <HighlightActionBar
          selection={pendingSelection}
          saving={savingHighlight}
          errorMessage={createError}
          onSave={() => void handleSaveHighlight()}
          onCancel={() => {
            setPendingSelection(null);
            setPendingClientKey(null);
            setCreateError(null);
            window.getSelection()?.removeAllRanges();
          }}
        />
      ) : null}

      {activeHighlight ? (
        <HighlightMemoPanel
          key={`${activeHighlight.id}-${activeHighlight.version}`}
          highlight={activeHighlight}
          busy={memoBusy}
          errorMessage={memoError}
          versionConflict={versionConflict}
          onSaveMemo={(memo) => void handleSaveMemo(memo)}
          onRemoveMemoOnly={() => void handleRemoveMemoOnly()}
          onDeleteHighlight={() => void handleDeleteHighlight()}
          onReloadLatest={() => void handleReloadLatestHighlight()}
          onClose={() => {
            setActiveHighlightId(null);
            setMemoError(null);
            setVersionConflict(false);
          }}
        />
      ) : null}
    </main>
  );
}
