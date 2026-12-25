/**
 * InsightLog 백엔드 REST API 호출과 통일 에러 파싱, {@code ETag}/{@code If-Match} 처리를 담당하는 클라이언트 모듈.
 */

import type {
  ApiErrorBody,
  ArticleCategoryResponse,
  ArticleDetailResponse,
  ArticleReadingStatusResponse,
  ArticleSummaryNoteResponse,
  CalendarResponse,
  CategoryItem,
  CreateCuratedArticleRequest,
  CreateCuratedArticleResponse,
  CreateHighlightRequest,
  CreateLibraryEntryResponse,
  HighlightColor,
  HighlightItem,
  HighlightMutationResponse,
  HomeResponse,
  LibraryEntryItem,
  LibraryEntryKindFilter,
  LibrarySearchResponse,
  NoteItem,
  NoteType,
  PublishedArticleSummary,
  ReadingPositionResponse,
  ReadingStatus,
} from "./types";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080").replace(/\/+$/, "");

/**
 * 백엔드 표준 에러 응답({@code code}, {@code message}, {@code details}, {@code retryable}) 또는
 * 네트워크 장애를 구조화해 표현하는 API 예외 클래스.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Record<string, unknown>;
  readonly retryable: boolean;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.name = "ApiError";
    this.status = status;
    this.code = body.code;
    this.details = body.details;
    this.retryable = body.retryable;
  }
}

/**
 * 알 수 없는 예외 객체를 표준 {@link ApiError} 인스턴스로 정규화한다.
 */
export function toApiError(
  error: unknown,
  fallbackMessage: string,
  fallbackCode = "UNKNOWN_ERROR",
): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  return new ApiError(0, {
    code: fallbackCode,
    message: fallbackMessage,
    details: {},
    retryable: true,
  });
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ data: T; response: Response }> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, {
      code: "NETWORK_ERROR",
      message: "서버에 연결하지 못했습니다. 네트워크 상태와 백엔드 실행 여부를 확인해 주세요.",
      details: {},
      retryable: true,
    });
  }

  if (!response.ok) {
    let errorBody: ApiErrorBody = {
      code: "INTERNAL_ERROR",
      message: "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      details: {},
      retryable: response.status >= 500,
    };
    try {
      const parsed = (await response.json()) as Partial<ApiErrorBody>;
      if (parsed && typeof parsed.code === "string" && typeof parsed.message === "string") {
        errorBody = {
          code: parsed.code,
          message: parsed.message,
          details: parsed.details && typeof parsed.details === "object" ? parsed.details : {},
          retryable: Boolean(parsed.retryable),
        };
      }
    } catch {
      // JSON 파싱 실패 시 기본 오류 메시지를 유지한다.
    }
    throw new ApiError(response.status, errorBody);
  }

  if (response.status === 204) {
    return { data: undefined as T, response };
  }

  const data = (await response.json()) as T;
  return { data, response };
}

/**
 * 홈 화면 대표 칼럼, 이어 읽기, 최근 표시 목록을 조회한다.
 */
export async function fetchHome(): Promise<HomeResponse> {
  const { data } = await requestJson<HomeResponse>("/api/v1/home", { method: "GET" });
  return data;
}

/**
 * 발행된 큐레이션 아티클 전체 목록을 최신 발행순으로 조회한다.
 */
export async function fetchPublishedArticles(): Promise<PublishedArticleSummary[]> {
  const { data } = await requestJson<PublishedArticleSummary[]>("/api/v1/articles", {
    method: "GET",
  });
  return data;
}

/**
 * 리더 화면용 발행 아티클 원문과 사용자 읽기 상태·하이라이트를 조회한다.
 */
export async function fetchArticleDetail(articleId: string): Promise<ArticleDetailResponse> {
  const { data } = await requestJson<ArticleDetailResponse>(
    `/api/v1/articles/${encodeURIComponent(articleId)}`,
    { method: "GET" },
  );
  return data;
}

/**
 * 사용자의 마지막 읽기 문단 위치를 저장한다.
 */
export async function updateReadingPosition(
  articleId: string,
  blockId: string,
): Promise<ReadingPositionResponse> {
  const { data } = await requestJson<ReadingPositionResponse>(
    `/api/v1/articles/${encodeURIComponent(articleId)}/reading-position`,
    {
      method: "PUT",
      keepalive: true,
      body: JSON.stringify({ blockId }),
    },
  );
  return data;
}

/**
 * 단일 문단 UTF-16 오프셋 하이라이트를 생성하거나 동일 {@code clientKey} 요청을 멱등 반환한다.
 */
export async function createHighlight(
  articleId: string,
  payload: CreateHighlightRequest,
): Promise<HighlightMutationResponse> {
  const { data, response } = await requestJson<HighlightItem & { articleId: string }>(
    `/api/v1/articles/${encodeURIComponent(articleId)}/highlights`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return { ...data, etag: response.headers.get("ETag") };
}

/**
 * {@code If-Match} 버전 검증과 함께 하이라이트 주석 또는 색상을 부분 수정한다.
 * {@code inlineMemo} 키를 생략하면 기존 주석을 보존한다.
 */
export async function patchHighlight(
  highlightId: string,
  version: number,
  payload: { inlineMemo?: string | null; colorCode?: HighlightColor },
): Promise<HighlightMutationResponse> {
  const { data, response } = await requestJson<HighlightItem & { articleId: string }>(
    `/api/v1/highlights/${encodeURIComponent(highlightId)}`,
    {
      method: "PATCH",
      headers: {
        "If-Match": `"${version}"`,
      },
      body: JSON.stringify(payload),
    },
  );
  return { ...data, etag: response.headers.get("ETag") };
}

/**
 * {@code If-Match} 버전 검증과 함께 하이라이트 주석을 수정하거나 제거({@code null})한다.
 */
export async function updateHighlightMemo(
  highlightId: string,
  version: number,
  inlineMemo: string | null,
): Promise<HighlightMutationResponse> {
  return patchHighlight(highlightId, version, { inlineMemo });
}

/**
 * 선택적 {@code If-Match} 버전 검증과 함께 하이라이트 전체를 삭제한다.
 */
export async function deleteHighlight(highlightId: string, version: number): Promise<void> {
  await requestJson<void>(`/api/v1/highlights/${encodeURIComponent(highlightId)}`, {
    method: "DELETE",
    headers: {
      "If-Match": `"${version}"`,
    },
  });
}

/**
 * 발행된 시드 아티클을 사용자의 서재에 명시적으로 연결한다({@code mode: "SEED"}).
 */
export async function createSeedLibraryEntry(
  articleId: string,
): Promise<CreateLibraryEntryResponse> {
  const { data } = await requestJson<CreateLibraryEntryResponse>("/api/v1/library/entries", {
    method: "POST",
    body: JSON.stringify({ mode: "SEED", articleId }),
  });
  return data;
}

/**
 * 서재 목록 또는 통합 검색 결과를 Keyset 커서 기반으로 조회한다.
 */
export async function fetchLibraryEntries(params: {
  kind?: LibraryEntryKindFilter;
  categoryId?: string | null;
  q?: string;
  cursor?: string | null;
  size?: number;
}): Promise<LibrarySearchResponse> {
  const search = new URLSearchParams();
  if (params.kind) search.set("kind", params.kind);
  if (params.categoryId) search.set("categoryId", params.categoryId);
  if (params.q && params.q.trim().length > 0) search.set("q", params.q.trim());
  if (params.cursor) search.set("cursor", params.cursor);
  if (params.size) search.set("size", String(params.size));
  const query = search.toString();
  const { data } = await requestJson<LibrarySearchResponse>(
    `/api/v1/library/entries${query ? `?${query}` : ""}`,
    { method: "GET" },
  );
  return data;
}

/**
 * 공개 HTTP(S) URL 본문을 추출해 리더 서재 항목으로 저장한다({@code mode: "URL"}).
 */
export async function importUrlLibraryEntry(url: string): Promise<CreateLibraryEntryResponse> {
  const { data } = await requestJson<CreateLibraryEntryResponse>("/api/v1/library/entries", {
    method: "POST",
    body: JSON.stringify({ mode: "URL", url }),
  });
  return data;
}

/**
 * 본문 추출 없이 URL을 링크 전용 카드로 저장한다({@code mode: "LINK"}).
 */
export async function saveLinkLibraryEntry(
  url: string,
  title?: string,
): Promise<CreateLibraryEntryResponse> {
  const { data } = await requestJson<CreateLibraryEntryResponse>("/api/v1/library/entries", {
    method: "POST",
    body: JSON.stringify({
      mode: "LINK",
      url,
      ...(title && title.trim().length > 0 ? { title: title.trim() } : {}),
    }),
  });
  return data;
}

/**
 * 기존 링크 카드의 본문을 재추출해 동일 {@code entryId}로 리더 항목에 승격한다.
 */
export async function promoteLibraryEntry(entryId: string): Promise<LibraryEntryItem> {
  const { data } = await requestJson<LibraryEntryItem>(
    `/api/v1/library/entries/${encodeURIComponent(entryId)}/promote`,
    { method: "POST" },
  );
  return data;
}

/**
 * 사용자의 커스텀 카테고리 목록을 정렬 순서대로 조회한다.
 */
export async function fetchCategories(): Promise<CategoryItem[]> {
  const { data } = await requestJson<CategoryItem[]>("/api/v1/categories", { method: "GET" });
  return data;
}

/**
 * 신규 커스텀 카테고리를 생성한다.
 */
export async function createCategory(payload: {
  name: string;
  colorHex: string;
  sortOrder?: number;
}): Promise<CategoryItem> {
  const { data } = await requestJson<CategoryItem>("/api/v1/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data;
}

/**
 * 커스텀 카테고리를 삭제한다.
 */
export async function deleteCategory(categoryId: string): Promise<void> {
  await requestJson<void>(`/api/v1/categories/${encodeURIComponent(categoryId)}`, {
    method: "DELETE",
  });
}

/**
 * 아티클에 커스텀 카테고리를 지정하거나 해제({@code null})한다.
 */
export async function assignArticleCategory(
  articleId: string,
  categoryId: string | null,
): Promise<ArticleCategoryResponse> {
  const { data } = await requestJson<ArticleCategoryResponse>(
    `/api/v1/articles/${encodeURIComponent(articleId)}/category`,
    {
      method: "PUT",
      body: JSON.stringify({ categoryId }),
    },
  );
  return data;
}

/**
 * 아티클의 읽기 상태({@code IN_PROGRESS} / {@code COMPLETED})를 전환한다.
 */
export async function updateArticleReadingStatus(
  articleId: string,
  readingStatus: ReadingStatus,
): Promise<ArticleReadingStatusResponse> {
  const { data } = await requestJson<ArticleReadingStatusResponse>(
    `/api/v1/articles/${encodeURIComponent(articleId)}/reading-status`,
    {
      method: "PUT",
      body: JSON.stringify({ readingStatus }),
    },
  );
  return data;
}

/**
 * 아티클의 Markdown 내보내기 본문을 조회한다.
 */
export async function exportArticleMarkdown(articleId: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(
      `${API_BASE_URL}/api/v1/articles/${encodeURIComponent(articleId)}/export/markdown`,
      {
        method: "GET",
        headers: { Accept: "text/markdown" },
        cache: "no-store",
      },
    );
  } catch {
    throw new ApiError(0, {
      code: "NETWORK_ERROR",
      message: "서버에 연결하지 못했습니다. 네트워크 상태와 백엔드 실행 여부를 확인해 주세요.",
      details: {},
      retryable: true,
    });
  }
  if (!response.ok) {
    throw new ApiError(response.status, {
      code: "EXPORT_FAILED",
      message: "Markdown 파일을 생성하지 못했습니다.",
      details: {},
      retryable: response.status >= 500,
    });
  }
  return response.text();
}

/**
 * 사용자의 통합 노트 목록을 유형·카테고리 필터와 함께 조회한다.
 */
export async function fetchNotes(params: {
  type?: NoteType | null;
  categoryId?: string | null;
}): Promise<NoteItem[]> {
  const search = new URLSearchParams();
  if (params.type) search.set("type", params.type);
  if (params.categoryId) search.set("categoryId", params.categoryId);
  const query = search.toString();
  const { data } = await requestJson<NoteItem[]>(`/api/v1/notes${query ? `?${query}` : ""}`, {
    method: "GET",
  });
  return data;
}

/**
 * 독립 직접 메모({@code DIRECT_MEMO})를 생성한다.
 */
export async function createDirectMemo(payload: {
  title: string;
  contentMd: string;
  categoryId?: string | null;
  recordedDate?: string | null;
}): Promise<NoteItem> {
  const { data } = await requestJson<NoteItem>("/api/v1/notes", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data;
}

/**
 * 단건 노트를 최신 버전과 함께 조회한다.
 */
export async function fetchNote(noteId: string): Promise<NoteItem> {
  const { data } = await requestJson<NoteItem>(`/api/v1/notes/${encodeURIComponent(noteId)}`, {
    method: "GET",
  });
  return data;
}

/**
 * {@code If-Match} 버전 검증과 함께 기존 노트를 부분 수정한다.
 * {@code categoryId} 키를 생략하면 기존 값을 유지한다.
 */
export async function updateNote(
  noteId: string,
  version: number,
  payload: {
    title?: string;
    contentMd?: string;
    categoryId?: string | null;
    recordedDate?: string;
  },
): Promise<NoteItem> {
  const { data } = await requestJson<NoteItem>(`/api/v1/notes/${encodeURIComponent(noteId)}`, {
    method: "PATCH",
    headers: {
      "If-Match": `"${version}"`,
    },
    body: JSON.stringify(payload),
  });
  return data;
}

/**
 * 선택적 {@code If-Match} 버전 검증과 함께 노트를 삭제한다.
 */
export async function deleteNote(noteId: string, version?: number): Promise<void> {
  await requestJson<void>(`/api/v1/notes/${encodeURIComponent(noteId)}`, {
    method: "DELETE",
    ...(version !== undefined ? { headers: { "If-Match": `"${version}"` } } : {}),
  });
}

/**
 * 아티클에 연결된 요약 노트를 조회한다.
 */
export async function fetchArticleSummaryNote(
  articleId: string,
): Promise<ArticleSummaryNoteResponse> {
  const { data } = await requestJson<ArticleSummaryNoteResponse>(
    `/api/v1/articles/${encodeURIComponent(articleId)}/summary`,
    { method: "GET" },
  );
  return data;
}

/**
 * 아티클 요약 노트를 생성하거나 갱신한다. 기존 요약 노트 수정 시 {@code If-Match} 버전을 함께 전달한다.
 */
export async function upsertArticleSummaryNote(
  articleId: string,
  payload: { title?: string; contentMd: string },
  version?: number,
): Promise<NoteItem> {
  const { data } = await requestJson<NoteItem>(
    `/api/v1/articles/${encodeURIComponent(articleId)}/summary`,
    {
      method: "PUT",
      ...(version !== undefined ? { headers: { "If-Match": `"${version}"` } } : {}),
      body: JSON.stringify(payload),
    },
  );
  return data;
}

/**
 * 아티클 요약 노트를 삭제한다.
 */
export async function deleteArticleSummaryNote(articleId: string): Promise<void> {
  await requestJson<void>(`/api/v1/articles/${encodeURIComponent(articleId)}/summary`, {
    method: "DELETE",
  });
}

/**
 * 지정 월({@code YYYY-MM})의 학습 활동 캘린더 집계를 조회한다.
 */
export async function fetchMonthlyCalendar(month?: string): Promise<CalendarResponse> {
  const query = month ? `?month=${encodeURIComponent(month)}` : "";
  const { data } = await requestJson<CalendarResponse>(`/api/v1/calendar${query}`, {
    method: "GET",
  });
  return data;
}

/** 현재 사용자의 마지막 읽기 문단 기반 진행률. */
export type Progress = { articleId: string; status: "COMPLETED" | "IN_PROGRESS" | "UNREAD"; percent: number };

export async function fetchProgress() {
  const { data } = await requestJson<Progress[]>("/api/v1/archive/progress");
  return new Map(data.map(row => [row.articleId, row]));
}

/** 표시 모음과 홈 재방문 위젯의 원문 인용 데이터. */
export type Passage = import("./types").RecentHighlight & { color: string };

export async function fetchPassages(revisit = false) {
  return (await requestJson<Passage[]>("/api/v1/archive/passages?revisit=" + revisit)).data;
}

/**
 * 데일리 큐레이션 아티클(Dots 붙여넣기 포함)을 생성·발행한다.
 */
export async function createCuratedArticle(
  payload: CreateCuratedArticleRequest,
): Promise<CreateCuratedArticleResponse> {
  const { data } = await requestJson<CreateCuratedArticleResponse>("/api/v1/admin/articles", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data;
}
