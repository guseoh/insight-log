"use client";

/**
 * 데스크톱 좌우 분할 읽기·노트 스튜디오(`/articles/[articleId]`) 클라이언트 뷰 컴포넌트.
 * 좌측 독립 스크롤 아티클 캔버스(고딕 기본 가독성, 목차 칩, SVG 도식, 플로팅 형광펜)와
 * 우측 독립 스크롤 실시간 노트 정리 스튜디오(`노트 정리` 기본 활성, 하이라이트 인용 삽입)를 나란히 배치한다.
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
import { getCategoryStyle } from "@/lib/editorial/categoryMeta";
import {
  resolveSingleBlockSelection,
  type ParagraphSelection,
} from "@/lib/highlight/segments";
import {
  ArrowLeftIcon,
  BookmarkIcon,
  CheckIcon,
  DownloadIcon,
  ExternalLinkIcon,
  HighlighterIcon,
} from "@/components/layout/Icons";
import { renderArticleVisualAfterBlock } from "./ArticleVisualBlock";
import {
  BlockRenderer,
  type ReaderFontFamily,
  type ReaderFontSize,
} from "./BlockRenderer";
import {
  FloatingHighlightToolbar,
  type FloatingAnchor,
} from "./FloatingHighlightToolbar";
import { KeyboardHighlightModal } from "./KeyboardHighlightModal";
import {
  ReaderAnnotationsRail,
  type ReaderRailTab,
} from "./ReaderAnnotationsRail";
import { useReadingPositionSync } from "./useReadingPositionSync";

type NotePaneSize = "normal" | "wide" | "hidden";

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

  const [toast, setToast] = useState<string | null>(null);
  const [pendingSelection, setPendingSelection] = useState<ParagraphSelection | null>(null);
  const [floatingAnchor, setFloatingAnchor] = useState<FloatingAnchor | null>(null);
  const [pendingClientKey, setPendingClientKey] = useState<string | null>(null);
  const [savingHighlight, setSavingHighlight] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);
  const [railTab, setRailTab] = useState<ReaderRailTab>("summary");
  const [notePaneSize, setNotePaneSize] = useState<NotePaneSize>("normal");
  const [memoPanelRevision, setMemoPanelRevision] = useState(0);
  const [focusMemoNonce, setFocusMemoNonce] = useState(0);
  const [memoBusy, setMemoBusy] = useState(false);
  const [memoError, setMemoError] = useState<string | null>(null);
  const [versionConflict, setVersionConflict] = useState(false);

  const [savingToLibrary, setSavingToLibrary] = useState(false);
  const [updatingState, setUpdatingState] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [fontSize, setFontSize] = useState<ReaderFontSize>("md");
  const [fontFamily, setFontFamily] = useState<ReaderFontFamily>("sans");
  const [keyboardModalOpen, setKeyboardModalOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  const readerScrollRef = useRef<HTMLDivElement | null>(null);
  const blockElementsRef = useRef<Map<string, HTMLElement>>(new Map());
  const blockTextByIdRef = useRef<Map<string, string>>(new Map());
  const blockOrderByIdRef = useRef<Map<string, number>>(new Map());
  const lastSavedBlockIdRef = useRef<string | null>(null);

  useReadingPositionSync(articleId, detail !== null, lastSavedBlockIdRef);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 3000);
  }, []);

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

      if (!scrollToInitialTarget) return;

      if (targetHighlightId) {
        const matched = response.highlights.find((h) => h.id === targetHighlightId);
        if (!matched) {
          showToast(
            fallbackQuote
              ? `“${fallbackQuote}” 위치를 본문에서 찾지 못했습니다.`
              : "요청한 표시 위치를 찾지 못했습니다.",
          );
          return;
        }
        setActiveHighlightId(matched.id);
        setRailTab("annotations");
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
    [fallbackQuote, showToast, targetHighlightId],
  );

  const reloadArticle = useCallback(
    async (scrollToInitialTarget = true) => {
      setLoading(true);
      setLoadError(null);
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
        if (!cancelled) setLoadError(toApiError(err, "아티클을 불러오지 못했습니다."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applyArticleResponse, articleId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && event.key.toLowerCase() === "h") {
        event.preventDefault();
        setKeyboardModalOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleReaderScroll = () => {
    const el = readerScrollRef.current;
    if (!el) return;
    const total = el.scrollHeight - el.clientHeight;
    setScrollProgress(total > 0 ? Math.min(100, Math.max(0, (el.scrollTop / total) * 100)) : 0);

    if (floatingAnchor) {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        setFloatingAnchor(null);
        setPendingSelection(null);
        return;
      }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      setFloatingAnchor({
        top: rect.top < 116 ? rect.bottom : rect.top,
        left: rect.left + rect.width / 2,
        placement: rect.top < 116 ? "below" : "above",
      });
    }
  };

  const headingBlocks = useMemo(
    () => (detail?.blocks ?? []).filter((b) => b.blockType === "HEADING"),
    [detail?.blocks],
  );

  const headingOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    headingBlocks.forEach((b, idx) => map.set(b.id, idx + 1));
    return map;
  }, [headingBlocks]);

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

  const clearSelectionToolbar = useCallback(() => {
    setPendingSelection(null);
    setFloatingAnchor(null);
    setPendingClientKey(null);
    setCreateError(null);
  }, []);

  const handleMouseUp = useCallback(() => {
    const sel = window.getSelection();
    const result = resolveSingleBlockSelection(
      sel,
      blockElementsRef.current,
      blockTextByIdRef.current,
    );
    if (!result) {
      clearSelectionToolbar();
      return;
    }
    if ("multiBlock" in result) {
      clearSelectionToolbar();
      showToast("한 문단 안에서만 하이라이트할 수 있습니다.");
      return;
    }
    if (!sel || sel.rangeCount === 0) return;
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    setCreateError(null);
    setPendingSelection(result.selection);
    setPendingClientKey(crypto.randomUUID());
    setFloatingAnchor({
      top: rect.top < 116 ? rect.bottom : rect.top,
      left: rect.left + rect.width / 2,
      placement: rect.top < 116 ? "below" : "above",
    });
  }, [clearSelectionToolbar, showToast]);

  const commitHighlight = async (
    selection: ParagraphSelection,
    clientKey: string,
    color: HighlightColor,
    openMemo: boolean,
  ) => {
    setSavingHighlight(true);
    setCreateError(null);
    try {
      const created = await createHighlight(articleId, {
        blockId: selection.blockId,
        clientKey,
        startOffset: selection.startOffset,
        endOffset: selection.endOffset,
        selectedText: selection.selectedText,
        colorCode: color,
        inlineMemo: null,
      });
      setHighlights((prev) => {
        const filtered = prev.filter((item) => item.id !== created.id);
        return sortHighlights([...filtered, created]);
      });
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
      clearSelectionToolbar();
      setActiveHighlightId(created.id);
      if (openMemo) {
        if (notePaneSize === "hidden") setNotePaneSize("normal");
        setRailTab("annotations");
        setFocusMemoNonce((n) => n + 1);
      }
      setMemoError(null);
      setVersionConflict(false);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "하이라이트를 저장하지 못했습니다.";
      setCreateError(message);
      showToast(message);
    } finally {
      setSavingHighlight(false);
    }
  };

  const handleChangeColor = async (target: HighlightItem, color: HighlightColor) => {
    setMemoBusy(true);
    setMemoError(null);
    setVersionConflict(false);
    try {
      const updated = await patchHighlight(target.id, target.version, { colorCode: color });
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

  const handleSaveMemo = async (target: HighlightItem, rawMemo: string) => {
    setMemoBusy(true);
    setMemoError(null);
    setVersionConflict(false);
    const normalized = rawMemo.trim().length === 0 ? null : rawMemo.trim();
    try {
      const updated = await updateHighlightMemo(target.id, target.version, normalized);
      setHighlights((prev) =>
        sortHighlights(prev.map((item) => (item.id === updated.id ? updated : item))),
      );
      showToast("주석을 저장했습니다.");
    } catch (err) {
      if (err instanceof ApiError) {
        setMemoError(err.message);
        setVersionConflict(err.status === 412);
      } else {
        setMemoError("주석을 저장하지 못했습니다.");
      }
    } finally {
      setMemoBusy(false);
    }
  };

  const handleRemoveMemoOnly = async (target: HighlightItem) => {
    setMemoBusy(true);
    setMemoError(null);
    setVersionConflict(false);
    try {
      const updated = await updateHighlightMemo(target.id, target.version, null);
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

  const handleDeleteHighlight = async (target: HighlightItem) => {
    setMemoBusy(true);
    setMemoError(null);
    setVersionConflict(false);
    try {
      await deleteHighlight(target.id, target.version);
      setHighlights((prev) => prev.filter((item) => item.id !== target.id));
      if (activeHighlightId === target.id) setActiveHighlightId(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setMemoError(err.message);
        setVersionConflict(err.status === 412);
      } else {
        setMemoError("삭제하지 못했습니다.");
      }
    } finally {
      setMemoBusy(false);
    }
  };

  const handleReloadLatest = async () => {
    const keepId = activeHighlightId;
    await reloadArticle(false);
    setMemoError(null);
    setVersionConflict(false);
    setMemoPanelRevision((prev) => prev + 1);
    if (keepId) setActiveHighlightId(keepId);
  };

  const handleAddToLibrary = async () => {
    if (!detail || detail.libraryEntry || savingToLibrary) return;
    setSavingToLibrary(true);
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
      showToast("서재에 저장되었습니다.");
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "서재 저장 실패");
    } finally {
      setSavingToLibrary(false);
    }
  };

  const handleAssignCategory = async (categoryId: string | null) => {
    if (!detail || updatingState) return;
    setUpdatingState(true);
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
      showToast(err instanceof ApiError ? err.message : "카테고리 지정 실패");
    } finally {
      setUpdatingState(false);
    }
  };

  const handleToggleReadingStatus = async () => {
    if (!detail || updatingState) return;
    const current = detail.readingState?.readingStatus ?? "IN_PROGRESS";
    const next = current === "COMPLETED" ? "IN_PROGRESS" : "COMPLETED";
    setUpdatingState(true);
    try {
      const updated = await updateArticleReadingStatus(articleId, next);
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
      showToast(next === "COMPLETED" ? "완독 처리되었습니다." : "진행 중으로 변경했습니다.");
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "상태 변경 실패");
    } finally {
      setUpdatingState(false);
    }
  };

  const handleExportMarkdown = async () => {
    if (exporting) return;
    setExporting(true);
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
      showToast(err instanceof ApiError ? err.message : "내보내기 실패");
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-56px)]">
        <div className="flex-1 p-12">
          <div className="mx-auto max-w-[660px] space-y-4">
            <div className="h-8 w-3/4 animate-pulse rounded bg-[var(--bg-surface)]" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-[var(--bg-surface)]" />
            <div className="mt-8 h-40 animate-pulse rounded-xl bg-[var(--bg-surface)]" />
          </div>
        </div>
        <div className="w-[460px] border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="h-64 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
        </div>
      </div>
    );
  }

  if (loadError || !detail) {
    return (
      <div className="mx-auto max-w-[560px] px-8 py-20">
        <section
          role="alert"
          className="space-y-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6"
        >
          <h1 className="text-lg font-semibold text-[var(--ink-primary)]">아티클을 열 수 없습니다</h1>
          <p className="text-sm text-[var(--ink-secondary)]">{loadError?.message ?? "존재하지 않는 글입니다."}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void reloadArticle()}
              className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-[var(--ink-inverse)]"
            >
              다시 시도
            </button>
            <Link
              href="/"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm text-[var(--ink-primary)]"
            >
              홈으로
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const categoryStyle = getCategoryStyle(detail.article.defaultCategoryName);
  const isCompleted = detail.readingState?.readingStatus === "COMPLETED";
  const paneWidthClass =
    notePaneSize === "wide" ? "w-[560px]" : notePaneSize === "normal" ? "w-[440px]" : "w-0";

  return (
    <div className="flex h-[calc(100vh-56px)] w-full overflow-hidden">
      {/* 좌측: 독립 스크롤 아티클 읽기 패널 */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* 리더 전용 보조 액션 바 */}
        <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-app)]">
          <div className="flex h-11 items-center justify-between gap-3 px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                href="/"
                className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              >
                <ArrowLeftIcon className="h-3.5 w-3.5" />
                <span>목록</span>
              </Link>

              <select
                aria-label="내 카테고리"
                value={detail.readingState?.categoryId ?? ""}
                disabled={updatingState}
                onChange={(e) =>
                  void handleAssignCategory(e.target.value === "" ? null : e.target.value)
                }
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--ink-primary)] focus:outline-none disabled:opacity-50"
              >
                <option value="">카테고리 미지정</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              {headingBlocks.length > 1 ? (
                <select
                  aria-label="섹션 바로가기"
                  defaultValue=""
                  onChange={(e) => {
                    if (!e.target.value) return;
                    document.getElementById(`block-${e.target.value}`)?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                    e.target.value = "";
                  }}
                  className="max-w-[180px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--ink-secondary)] focus:outline-none"
                >
                  <option value="">목차 이동 ({headingBlocks.length})</option>
                  {headingBlocks.map((h, idx) => (
                    <option key={h.id} value={h.id}>
                      {idx + 1}. {h.contentText}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <div className="flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setFontFamily((f) => (f === "sans" ? "serif" : "sans"))}
                  className="rounded px-2 py-0.5 font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                >
                  {fontFamily === "sans" ? "고딕" : "명조"}
                </button>
                <span className="h-3 w-px bg-[var(--border-subtle)]" />
                <button
                  type="button"
                  onClick={() => setFontSize((s) => (s === "lg" ? "md" : "sm"))}
                  disabled={fontSize === "sm"}
                  className="rounded px-1.5 py-0.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-30"
                >
                  A−
                </button>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => (s === "sm" ? "md" : "lg"))}
                  disabled={fontSize === "lg"}
                  className="rounded px-1.5 py-0.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-30"
                >
                  A+
                </button>
              </div>

              <button
                type="button"
                title="키보드 구절 선택 (Alt+H)"
                onClick={() => setKeyboardModalOpen(true)}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                <HighlighterIcon className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                disabled={savingToLibrary || Boolean(detail.libraryEntry)}
                onClick={() => void handleAddToLibrary()}
                className="flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-60"
              >
                <BookmarkIcon
                  className="h-3.5 w-3.5"
                  fill={detail.libraryEntry ? "currentColor" : "none"}
                />
                <span>{detail.libraryEntry ? "서재됨" : "서재"}</span>
              </button>

              <button
                type="button"
                disabled={updatingState}
                onClick={() => void handleToggleReadingStatus()}
                className={`flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium ${
                  isCompleted
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <CheckIcon className="h-3.5 w-3.5" />
                <span>{isCompleted ? "완독됨" : "완독"}</span>
              </button>

              <button
                type="button"
                disabled={exporting}
                title="Markdown 내보내기"
                onClick={() => void handleExportMarkdown()}
                className="flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                <DownloadIcon className="h-3.5 w-3.5" />
                <span>MD</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setNotePaneSize((prev) =>
                    prev === "normal" ? "wide" : prev === "wide" ? "hidden" : "normal",
                  )
                }
                className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
              >
                {notePaneSize === "normal"
                  ? "노트 넓게"
                  : notePaneSize === "wide"
                    ? "노트 접기"
                    : "노트 열기"}
              </button>
            </div>
          </div>
          {/* 진행률 바 */}
          <div className="h-[2px] w-full bg-transparent">
            <div
              className="h-full transition-[width] duration-150"
              style={{ width: `${scrollProgress}%`, backgroundColor: categoryStyle.accentHex }}
            />
          </div>
        </div>

        {/* 독립 스크롤 아티클 시트 */}
        <div
          ref={readerScrollRef}
          onScroll={handleReaderScroll}
          className="flex-1 overflow-y-auto px-6 py-8"
        >
          <article className="mx-auto max-w-[700px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-10 py-10 shadow-[var(--shadow-sm)]">
            <header className="mb-8 space-y-3 border-b border-[var(--border-subtle)] pb-7">
              <div className="flex items-center gap-2 text-xs">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold"
                  style={{ color: categoryStyle.accentHex, backgroundColor: categoryStyle.softBg }}
                >
                  {detail.article.defaultCategoryName}
                </span>
                <span className="text-[var(--ink-muted)]">
                  약 {detail.article.estimatedReadMinutes}분
                </span>
                {detail.article.publishDate ? (
                  <span className="text-[var(--ink-muted)]">· {detail.article.publishDate}</span>
                ) : null}
              </div>

              <h1 className="text-[28px] font-bold leading-[1.32] tracking-[-0.02em] text-[var(--ink-primary)]">
                {detail.article.title}
              </h1>

              {detail.article.subtitle ? (
                <p className="text-[15.5px] leading-[1.65] text-[var(--ink-secondary)]">
                  {detail.article.subtitle}
                </p>
              ) : null}

              {detail.libraryEntry?.sourceUrl ? (
                <div className="flex items-center gap-3 pt-1 text-xs text-[var(--ink-muted)]">
                  {detail.libraryEntry.sourceAuthor ? (
                    <span>{detail.libraryEntry.sourceAuthor}</span>
                  ) : null}
                  {detail.libraryEntry.sourcePublishedAt ? (
                    <span>{detail.libraryEntry.sourcePublishedAt}</span>
                  ) : null}
                  <a
                    href={detail.libraryEntry.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--accent-brand)] hover:underline"
                  >
                    원문 <ExternalLinkIcon className="h-3 w-3" />
                  </a>
                </div>
              ) : null}
            </header>

            <div onMouseUp={handleMouseUp} className="space-y-5">
              {detail.blocks.map((block) => (
                <div key={block.id}>
                  <BlockRenderer
                    block={block}
                    headingIndex={headingOrderMap.get(block.id)}
                    highlights={highlightsByBlockId.get(block.id) ?? []}
                    activeHighlightId={activeHighlightId}
                    fontSize={fontSize}
                    fontFamily={fontFamily}
                    registerBlockRef={registerBlockRef}
                    onSelectHighlight={(item) => {
                      clearSelectionToolbar();
                      setMemoError(null);
                      setVersionConflict(false);
                      setActiveHighlightId(item.id);
                      if (notePaneSize === "hidden") setNotePaneSize("normal");
                      setRailTab("annotations");
                    }}
                  />
                  {renderArticleVisualAfterBlock(articleId, block.blockOrder)}
                </div>
              ))}
            </div>
          </article>
        </div>
      </div>

      {/* 우측: 실시간 노트 정리 스튜디오 패널 */}
      {notePaneSize !== "hidden" ? (
        <ReaderAnnotationsRail
          articleId={articleId}
          articleTitle={detail.article.title}
          paneWidthClass={paneWidthClass}
          activeTab={railTab}
          onTabChange={setRailTab}
          highlights={highlights}
          activeHighlightId={activeHighlightId}
          memoPanelRevision={memoPanelRevision}
          focusMemoNonce={focusMemoNonce}
          memoBusy={memoBusy}
          memoError={memoError}
          versionConflict={versionConflict}
          relatedResources={detail.article.relatedResources}
          keyTakeaways={detail.article.keyTakeaways}
          reflectionPrompts={detail.article.reflectionPrompts}
          onSelectHighlight={(item) => {
            setMemoError(null);
            setVersionConflict(false);
            setActiveHighlightId(item.id);
            document.getElementById(`highlight-${item.id}`)?.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });
          }}
          onChangeColor={(item, color) => void handleChangeColor(item, color)}
          onSaveMemo={(item, memo) => void handleSaveMemo(item, memo)}
          onRemoveMemoOnly={(item) => void handleRemoveMemoOnly(item)}
          onDeleteHighlight={(item) => void handleDeleteHighlight(item)}
          onReloadLatest={() => void handleReloadLatest()}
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
      ) : null}

      {pendingSelection && floatingAnchor && pendingClientKey ? (
        <FloatingHighlightToolbar
          anchor={floatingAnchor}
          selectedText={pendingSelection.selectedText}
          saving={savingHighlight}
          errorMessage={createError}
          onHighlight={(color, openMemo) =>
            void commitHighlight(pendingSelection, pendingClientKey, color, openMemo)
          }
          onDismiss={clearSelectionToolbar}
        />
      ) : null}

      <KeyboardHighlightModal
        open={keyboardModalOpen}
        blocks={detail.blocks}
        onCommit={(selection, color) =>
          void commitHighlight(selection, crypto.randomUUID(), color, false)
        }
        onClose={() => setKeyboardModalOpen(false)}
      />

      {toast ? (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-zinc-700/70 bg-zinc-900/95 px-4 py-2 text-xs font-medium text-white shadow-[var(--shadow-pop)]"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}
