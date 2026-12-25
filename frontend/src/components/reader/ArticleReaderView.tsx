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
  assignArticleCategory,
  createHighlight,
  createSeedLibraryEntry,
  deleteHighlight,
  exportArticleMarkdown,
  fetchArticleDetail,
  fetchCategories,
  patchHighlight,
  toApiError,
  updateArticleReadingStatus,
  updateHighlightMemo,
} from "@/lib/api/client";
import type {
  ArticleDetailResponse,
  CategoryItem,
  HighlightColor,
  HighlightItem,
} from "@/lib/api/types";
import {
  resolveSingleBlockSelection,
  type ParagraphSelection,
} from "@/lib/highlight/segments";
import { ArticleReaderHeader } from "./ArticleReaderHeader";
import { ArticleSummarySection } from "./ArticleSummarySection";
import { BlockRenderer } from "./BlockRenderer";
import { HighlightActionBar } from "./HighlightActionBar";
import { HighlightMemoPanel } from "./HighlightMemoPanel";
import { RelatedResourcesSection } from "./RelatedResourcesSection";
import { useReadingPositionSync } from "./useReadingPositionSync";

export function ArticleReaderView() {
  const params = useParams<{ articleId: string }>();
  const searchParams = useSearchParams();
  const articleId = params.articleId;
  const targetHighlightId = searchParams.get("highlightId");
  const fallbackQuote = searchParams.get("quote");

  const [detail, setDetail] = useState<ArticleDetailResponse | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [highlights, setHighlights] = useState<HighlightItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiError | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [pendingSelection, setPendingSelection] = useState<ParagraphSelection | null>(null);
  const [pendingColor, setPendingColor] = useState<HighlightColor>("YELLOW");
  const [pendingClientKey, setPendingClientKey] = useState<string | null>(null);
  const [savingHighlight, setSavingHighlight] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);
  const [memoPanelRevision, setMemoPanelRevision] = useState(0);
  const [memoBusy, setMemoBusy] = useState(false);
  const [memoError, setMemoError] = useState<string | null>(null);
  const [versionConflict, setVersionConflict] = useState(false);
  const [savingToLibrary, setSavingToLibrary] = useState(false);
  const [updatingState, setUpdatingState] = useState(false);
  const [exporting, setExporting] = useState(false);

  const blockElementsRef = useRef<Map<string, HTMLElement>>(new Map());
  const blockTextByIdRef = useRef<Map<string, string>>(new Map());
  const blockOrderByIdRef = useRef<Map<string, number>>(new Map());
  const lastSavedBlockIdRef = useRef<string | null>(null);

  useReadingPositionSync(articleId, detail !== null, lastSavedBlockIdRef);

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
        setLoadError(toApiError(err, "아티클을 불러오지 못했습니다."));
      } finally {
        setLoading(false);
      }
    },
    [applyArticleResponse, articleId],
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchArticleDetail(articleId),
      fetchCategories().catch(() => [] as CategoryItem[]),
    ])
      .then(([response, categoryList]) => {
        if (!cancelled) {
          setLoadError(null);
          setCategories(categoryList);
          applyArticleResponse(response, true);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(toApiError(err, "아티클을 불러오지 못했습니다."));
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
        colorCode: pendingColor,
        inlineMemo: null,
      });
      setHighlights((prev) => {
        const filtered = prev.filter((item) => item.id !== created.id);
        return sortHighlights([...filtered, created]);
      });
      // 첫 하이라이트 저장 시 서버가 시드 글을 서재에 자동 연결하므로 헤더 상태를 즉시 동기화한다.
      setDetail((prev) =>
        prev && prev.libraryEntry === null
          ? {
              ...prev,
              libraryEntry: {
                id: "linked-by-highlight",
                entryKind: "READER",
                sourceUrl: null,
                sourceAuthor: null,
                sourcePublishedAt: null,
                lastActivityAt: created.createdAt,
              },
            }
          : prev,
      );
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

  const handleChangeHighlightColor = async (color: HighlightColor) => {
    if (!activeHighlight) return;
    setMemoBusy(true);
    setMemoError(null);
    setVersionConflict(false);
    try {
      const updated = await patchHighlight(activeHighlight.id, activeHighlight.version, {
        colorCode: color,
      });
      setHighlights((prev) =>
        sortHighlights(prev.map((item) => (item.id === updated.id ? updated : item))),
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setMemoError(err.message);
        setVersionConflict(err.status === 412);
      } else {
        setMemoError("색상을 변경하지 못했습니다.");
      }
    } finally {
      setMemoBusy(false);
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
      setMemoPanelRevision((prev) => prev + 1);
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
    setMemoPanelRevision((prev) => prev + 1);
    if (keepId) {
      setActiveHighlightId(keepId);
    }
  };

  const handleAssignCategory = async (categoryId: string | null) => {
    if (!detail || updatingState) return;
    setUpdatingState(true);
    setNotice(null);
    try {
      const updated = await assignArticleCategory(articleId, categoryId);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              readingState: prev.readingState
                ? { ...prev.readingState, categoryId: updated.categoryId }
                : {
                    categoryId: updated.categoryId,
                    lastBlockId: null,
                    readingStatus: "IN_PROGRESS",
                    lastReadAt: new Date().toISOString(),
                    completedAt: null,
                  },
            }
          : prev,
      );
    } catch (err) {
      setNotice(
        err instanceof ApiError ? err.message : "카테고리를 지정하지 못했습니다.",
      );
    } finally {
      setUpdatingState(false);
    }
  };

  const handleToggleReadingStatus = async () => {
    if (!detail || updatingState) return;
    const currentStatus = detail.readingState?.readingStatus ?? "IN_PROGRESS";
    const nextStatus = currentStatus === "COMPLETED" ? "IN_PROGRESS" : "COMPLETED";
    setUpdatingState(true);
    setNotice(null);
    try {
      const updated = await updateArticleReadingStatus(articleId, nextStatus);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              readingState: prev.readingState
                ? {
                    ...prev.readingState,
                    readingStatus: updated.readingStatus,
                    completedAt: updated.completedAt,
                  }
                : {
                    categoryId: null,
                    lastBlockId: null,
                    readingStatus: updated.readingStatus,
                    lastReadAt: updated.completedAt ?? new Date().toISOString(),
                    completedAt: updated.completedAt,
                  },
            }
          : prev,
      );
    } catch (err) {
      setNotice(
        err instanceof ApiError ? err.message : "읽기 상태를 변경하지 못했습니다.",
      );
    } finally {
      setUpdatingState(false);
    }
  };

  const handleExportMarkdown = async () => {
    if (exporting) return;
    setExporting(true);
    setNotice(null);
    try {
      const markdown = await exportArticleMarkdown(articleId);
      const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `article-${articleId}.md`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setNotice(
        err instanceof ApiError ? err.message : "Markdown 파일을 내보내지 못했습니다.",
      );
    } finally {
      setExporting(false);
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
        <ArticleReaderHeader
          article={detail.article}
          libraryEntry={detail.libraryEntry}
          categories={categories}
          selectedCategoryId={detail.readingState?.categoryId ?? null}
          readingStatus={detail.readingState?.readingStatus ?? "IN_PROGRESS"}
          savingToLibrary={savingToLibrary}
          updatingState={updatingState}
          exporting={exporting}
          onAddToLibrary={() => void handleAddToLibrary()}
          onAssignCategory={(categoryId) => void handleAssignCategory(categoryId)}
          onToggleReadingStatus={() => void handleToggleReadingStatus()}
          onExportMarkdown={() => void handleExportMarkdown()}
        />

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

        <ArticleSummarySection
          articleId={articleId}
          articleTitle={detail.article.title}
          onSummarySaved={() => {
            setDetail((prev) =>
              prev && prev.libraryEntry === null
                ? {
                    ...prev,
                    libraryEntry: {
                      id: "linked-by-summary",
                      entryKind: "READER",
                      sourceUrl: null,
                      sourceAuthor: null,
                      sourcePublishedAt: null,
                      lastActivityAt: new Date().toISOString(),
                    },
                  }
                : prev,
            );
          }}
        />

        <RelatedResourcesSection
          relatedResources={detail.article.relatedResources}
          keyTakeaways={detail.article.keyTakeaways}
          reflectionPrompts={detail.article.reflectionPrompts}
        />
      </article>

      {pendingSelection ? (
        <HighlightActionBar
          selection={pendingSelection}
          selectedColor={pendingColor}
          saving={savingHighlight}
          errorMessage={createError}
          onSelectColor={setPendingColor}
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
          key={`${activeHighlight.id}-${memoPanelRevision}`}
          highlight={activeHighlight}
          busy={memoBusy}
          errorMessage={memoError}
          versionConflict={versionConflict}
          onChangeColor={(color) => void handleChangeHighlightColor(color)}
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
