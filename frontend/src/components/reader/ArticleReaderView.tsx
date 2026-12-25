"use client";

/**
 * 데스크톱 3단 리더 워크벤치(`/articles/[articleId]`) 클라이언트 뷰 컴포넌트.
 * 좌측 목차(TOC)·메타 레일, 중앙 에디토리얼 본문·SVG 도식·플로팅 인라인 형광펜 툴바,
 * 우측 주석/요약/참고 자료 탭 인스펙터를 유기적으로 결합한다.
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
  const [railTab, setRailTab] = useState<ReaderRailTab>("annotations");
  const [memoPanelRevision, setMemoPanelRevision] = useState(0);
  const [focusMemoNonce, setFocusMemoNonce] = useState(0);
  const [memoBusy, setMemoBusy] = useState(false);
  const [memoError, setMemoError] = useState<string | null>(null);
  const [versionConflict, setVersionConflict] = useState(false);

  const [savingToLibrary, setSavingToLibrary] = useState(false);
  const [updatingState, setUpdatingState] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [fontSize, setFontSize] = useState<ReaderFontSize>("md");
  const [fontFamily, setFontFamily] = useState<ReaderFontFamily>("serif");
  const [keyboardModalOpen, setKeyboardModalOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);

  const blockElementsRef = useRef<Map<string, HTMLElement>>(new Map());
  const blockTextByIdRef = useRef<Map<string, string>>(new Map());
  const blockOrderByIdRef = useRef<Map<string, number>>(new Map());
  const lastSavedBlockIdRef = useRef<string | null>(null);

  useReadingPositionSync(articleId, detail !== null, lastSavedBlockIdRef);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 3200);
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

      const firstHeading = response.blocks.find((b) => b.blockType === "HEADING");
      if (firstHeading) {
        setActiveHeadingId(firstHeading.id);
      }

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
        if (!cancelled) {
          setLoadError(toApiError(err, "아티클을 불러오지 못했습니다."));
        }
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

  const headingBlocks = useMemo(
    () => (detail?.blocks ?? []).filter((b) => b.blockType === "HEADING"),
    [detail?.blocks],
  );

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - window.innerHeight;
      setScrollProgress(total > 0 ? Math.min(100, Math.max(0, (window.scrollY / total) * 100)) : 0);

      for (let i = headingBlocks.length - 1; i >= 0; i -= 1) {
        const el = document.getElementById(`block-${headingBlocks[i].id}`);
        if (el && el.getBoundingClientRect().top <= 160) {
          setActiveHeadingId(headingBlocks[i].id);
          return;
        }
      }
      if (headingBlocks.length > 0) {
        setActiveHeadingId(headingBlocks[0].id);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [headingBlocks]);

  useEffect(() => {
    if (!floatingAnchor) return;
    const hideOnScroll = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        setFloatingAnchor(null);
        setPendingSelection(null);
        return;
      }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      setFloatingAnchor({
        top: rect.top < 76 ? rect.bottom : rect.top,
        left: rect.left + rect.width / 2,
        placement: rect.top < 76 ? "below" : "above",
      });
    };
    window.addEventListener("scroll", hideOnScroll, { passive: true });
    return () => window.removeEventListener("scroll", hideOnScroll);
  }, [floatingAnchor]);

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
      top: rect.top < 76 ? rect.bottom : rect.top,
      left: rect.left + rect.width / 2,
      placement: rect.top < 76 ? "below" : "above",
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
      setRailTab("annotations");
      setMemoError(null);
      setVersionConflict(false);
      if (openMemo) {
        setFocusMemoNonce((n) => n + 1);
      }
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
      if (activeHighlightId === target.id) {
        setActiveHighlightId(null);
      }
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
      showToast(err instanceof ApiError ? err.message : "서재 저장에 실패했습니다.");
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
      <div className="mx-auto max-w-[740px] space-y-5 px-8 py-14">
        <div className="h-5 w-24 animate-pulse rounded bg-[var(--bg-subtle)]" />
        <div className="h-10 w-4/5 animate-pulse rounded bg-[var(--bg-subtle)]" />
        <div className="h-5 w-2/3 animate-pulse rounded bg-[var(--bg-subtle)]" />
        <div className="space-y-3 pt-8">
          <div className="h-28 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
          <div className="h-28 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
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

  return (
    <div className="flex min-h-screen flex-col">
      {/* 상단 고정 리더 툴바 */}
      <header className="sticky top-0 z-20 h-[53px] border-b border-[var(--border-subtle)] bg-[var(--bg-app)]/90 backdrop-blur-md">
        <div className="flex h-full items-center justify-between gap-4 px-5">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
            >
              <ArrowLeftIcon className="h-3.5 w-3.5" />
              <span>홈</span>
            </Link>
            <span className="text-[var(--border-strong)]">/</span>
            <span
              className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
              style={{ color: categoryStyle.accentHex, backgroundColor: categoryStyle.softBg }}
            >
              {detail.article.defaultCategoryName}
            </span>
            <span className="truncate text-xs font-medium text-[var(--ink-secondary)]">
              {detail.article.title}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* 글꼴·크기 조절 */}
            <div className="flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setFontFamily((f) => (f === "serif" ? "sans" : "serif"))}
                title="본문 서체 전환"
                className="rounded px-2 py-1 font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              >
                {fontFamily === "serif" ? "명조" : "고딕"}
              </button>
              <span className="h-3.5 w-px bg-[var(--border-subtle)]" />
              <button
                type="button"
                onClick={() => setFontSize((s) => (s === "lg" ? "md" : "sm"))}
                disabled={fontSize === "sm"}
                className="rounded px-1.5 py-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-30"
              >
                A−
              </button>
              <button
                type="button"
                onClick={() => setFontSize((s) => (s === "sm" ? "md" : "lg"))}
                disabled={fontSize === "lg"}
                className="rounded px-1.5 py-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-30"
              >
                A+
              </button>
            </div>

            <button
              type="button"
              title="키보드 구절 선택 (Alt+H)"
              onClick={() => setKeyboardModalOpen(true)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            >
              <HighlighterIcon className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              disabled={savingToLibrary || Boolean(detail.libraryEntry)}
              onClick={() => void handleAddToLibrary()}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                detail.libraryEntry
                  ? "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                  : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              <BookmarkIcon className="h-3.5 w-3.5" fill={detail.libraryEntry ? "currentColor" : "none"} />
              <span>{detail.libraryEntry ? "서재됨" : "서재"}</span>
            </button>

            <button
              type="button"
              disabled={updatingState}
              onClick={() => void handleToggleReadingStatus()}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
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
              className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] disabled:opacity-50"
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              <span>MD</span>
            </button>
          </div>
        </div>
        {/* 읽기 진행 바 */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-transparent"
        >
          <div
            className="h-full transition-[width] duration-150"
            style={{ width: `${scrollProgress}%`, backgroundColor: categoryStyle.accentHex }}
          />
        </div>
      </header>

      {/* 3단 데스크톱 읽기 워크벤치 */}
      <div className="flex flex-1">
        {/* 좌측 목차 & 메타 레일 */}
        <aside
          aria-label="문서 목차"
          className="sticky top-[53px] hidden h-[calc(100vh-53px)] w-[240px] shrink-0 flex-col overflow-y-auto border-r border-[var(--border-subtle)] px-5 py-8 xl:flex"
        >
          <div className="space-y-6">
            <div>
              <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-widest text-[var(--ink-muted)]">
                목차
              </p>
              <nav className="space-y-1">
                {headingBlocks.map((heading) => {
                  const active = activeHeadingId === heading.id;
                  return (
                    <a
                      key={heading.id}
                      href={`#block-${heading.id}`}
                      onClick={() => setActiveHeadingId(heading.id)}
                      className={`block border-l-2 py-1 pl-3 text-[12.5px] leading-snug transition-colors ${
                        active
                          ? "border-[var(--accent-brand)] font-semibold text-[var(--ink-primary)]"
                          : "border-transparent text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink-secondary)]"
                      }`}
                    >
                      {heading.contentText}
                    </a>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-5 text-xs">
              <div className="flex items-center justify-between text-[var(--ink-muted)]">
                <span>진행률</span>
                <span className="font-semibold text-[var(--ink-primary)]">
                  {Math.round(scrollProgress)}%
                </span>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="reader-category-rail" className="block text-[11px] text-[var(--ink-muted)]">
                  내 카테고리
                </label>
                <select
                  id="reader-category-rail"
                  value={detail.readingState?.categoryId ?? ""}
                  disabled={updatingState}
                  onChange={(e) => void handleAssignCategory(e.target.value === "" ? null : e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:border-[var(--accent-brand)] focus:outline-none disabled:opacity-50"
                >
                  <option value="">미지정</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between text-[var(--ink-muted)]">
                <span>분량</span>
                <span>약 {detail.article.estimatedReadMinutes}분</span>
              </div>
              {detail.article.publishDate ? (
                <div className="flex items-center justify-between text-[var(--ink-muted)]">
                  <span>발행</span>
                  <span>{detail.article.publishDate}</span>
                </div>
              ) : null}
              <div className="flex items-center justify-between text-[var(--ink-muted)]">
                <span>표시</span>
                <span>{highlights.length}개</span>
              </div>
            </div>
          </div>
        </aside>

        {/* 중앙 에디토리얼 본문 캔버스 */}
        <main className="min-w-0 flex-1 bg-[var(--bg-app)]">
          <article className="mx-auto max-w-[740px] px-8 pb-32 pt-10">
            {/* 히어로 헤더 */}
            <header className="mb-10 space-y-4 border-b border-[var(--border-subtle)] pb-8">
              <div className="flex items-center gap-2.5">
                <span
                  className="h-1.5 w-6 rounded-full"
                  style={{ backgroundColor: categoryStyle.accentHex }}
                />
                <span
                  className="text-[11px] font-bold tracking-[0.14em]"
                  style={{ color: categoryStyle.accentHex }}
                >
                  {categoryStyle.english} · {detail.article.defaultCategoryName}
                </span>
                <span className="text-xs text-[var(--ink-muted)]">
                  · 약 {detail.article.estimatedReadMinutes}분
                </span>
                {detail.article.publishDate ? (
                  <span className="text-xs text-[var(--ink-muted)]">
                    · {detail.article.publishDate}
                  </span>
                ) : null}
              </div>

              <h1 className="text-[32px] font-bold leading-[1.28] tracking-[-0.02em] text-[var(--ink-primary)]">
                {detail.article.title}
              </h1>

              {detail.article.subtitle ? (
                <p className="text-[17px] leading-[1.6] text-[var(--ink-secondary)]">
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

            {/* 본문 + 도식 인터리브 */}
            <div onMouseUp={handleMouseUp} className="space-y-6">
              {detail.blocks.map((block) => (
                <div key={block.id}>
                  <BlockRenderer
                    block={block}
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
                      setRailTab("annotations");
                    }}
                  />
                  {renderArticleVisualAfterBlock(articleId, block.blockOrder)}
                </div>
              ))}
            </div>
          </article>
        </main>

        {/* 우측 주석/요약/참고 자료 워크벤치 레일 */}
        <ReaderAnnotationsRail
          articleId={articleId}
          articleTitle={detail.article.title}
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
      </div>

      {/* 플로팅 인라인 형광펜 툴바 */}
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
