/**
 * REST API 명세({@code docs/API_SPEC.md})와 1:1로 대응하는 프론트엔드 도메인·API 타입 정의 모듈.
 * 모든 식별자 ID는 JavaScript Number 정밀도 손실 방지를 위해 문자열로 표현한다.
 */

export type ArticleSourceType = "CURATED" | "USER_CUSTOM";
export type BlockType = "HEADING" | "PARAGRAPH" | "QUOTE" | "IMAGE";
export type ReadingStatus = "IN_PROGRESS" | "COMPLETED";
export type RelatedResourceType = "PERSONAL_BLOG" | "EXPERT_ARTICLE" | "BOOK";
export type HighlightColor = "YELLOW" | "GREEN" | "BLUE" | "PINK";
export type EntryKind = "READER" | "LINK";
export type LibraryEntryKindFilter = "ALL" | "READER" | "LINK";
export type NoteType = "ARTICLE_SUMMARY" | "DIRECT_MEMO";
export type ActivityType =
  | "HIGHLIGHT_CREATED"
  | "ARTICLE_SUMMARY_SAVED"
  | "ARTICLE_COMPLETED"
  | "DIRECT_MEMO_SAVED";
export type ActivityTargetType = "ARTICLE" | "DIRECT_MEMO";

export interface ApiErrorBody {
  code: string;
  message: string;
  details: Record<string, unknown>;
  retryable: boolean;
}

export interface RelatedResource {
  type: RelatedResourceType;
  title: string;
  url: string | null;
  author: string | null;
  reason: string;
}

export interface FeaturedArticle {
  id: string;
  title: string;
  subtitle: string | null;
  defaultCategoryName: string;
  estimatedReadMinutes: number;
  publishDate: string | null;
  relatedResourceCount: number;
}

export type PublishedArticleSummary = FeaturedArticle;

export interface ResumeEntry {
  entryId: string;
  articleId: string;
  title: string;
  defaultCategoryName: string | null;
  lastBlockId: string | null;
  lastActivityAt: string;
  highlightCount: number;
}

export interface RecentHighlight {
  highlightId: string;
  articleId: string;
  articleTitle: string;
  blockId: string;
  selectedText: string;
  inlineMemo: string | null;
  createdAt: string;
}

export interface HomeResponse {
  featuredArticle: FeaturedArticle | null;
  resumeEntry: ResumeEntry | null;
  recentHighlights: RecentHighlight[];
}

export interface ArticleSummary {
  id: string;
  title: string;
  subtitle: string | null;
  defaultCategoryName: string;
  sourceType: ArticleSourceType;
  publishDate: string | null;
  estimatedReadMinutes: number;
  keyTakeaways: string[];
  reflectionPrompts: string[];
  relatedResources: RelatedResource[];
}

export interface ArticleBlock {
  id: string;
  blockOrder: number;
  blockType: BlockType;
  contentText: string;
}

export interface LibraryEntrySummary {
  id: string;
  entryKind: EntryKind;
  sourceUrl: string | null;
  sourceAuthor: string | null;
  sourcePublishedAt: string | null;
  lastActivityAt: string;
}

export interface ReadingStateSummary {
  categoryId: string | null;
  lastBlockId: string | null;
  readingStatus: ReadingStatus;
  lastReadAt: string;
  completedAt: string | null;
}

export interface CategoryItem {
  id: string;
  name: string;
  colorHex: string;
  sortOrder: number;
}

export interface ArticleCategoryResponse {
  articleId: string;
  categoryId: string | null;
}

export interface ArticleReadingStatusResponse {
  articleId: string;
  readingStatus: ReadingStatus;
  completedAt: string | null;
}

export interface HighlightItem {
  id: string;
  blockId: string;
  clientKey: string;
  startOffset: number;
  endOffset: number;
  selectedText: string;
  colorCode: HighlightColor;
  inlineMemo: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ArticleDetailResponse {
  article: ArticleSummary;
  blocks: ArticleBlock[];
  libraryEntry: LibraryEntrySummary | null;
  readingState: ReadingStateSummary | null;
  highlights: HighlightItem[];
}

export interface ReadingPositionResponse {
  articleId: string;
  lastBlockId: string;
  lastReadAt: string;
}

export interface CreateHighlightRequest {
  blockId: string;
  clientKey: string;
  startOffset: number;
  endOffset: number;
  selectedText: string;
  colorCode?: HighlightColor;
  inlineMemo: string | null;
}

export interface HighlightMutationResponse extends HighlightItem {
  articleId: string;
  etag: string | null;
}

export interface LibraryEntryItem {
  entryId: string;
  entryKind: EntryKind;
  articleId: string | null;
  title: string;
  defaultCategoryName: string | null;
  sourceUrl: string | null;
  sourceAuthor: string | null;
  sourcePublishedAt: string | null;
  lastActivityAt: string;
  highlightCount: number;
  lastBlockId: string | null;
}

export interface CreateLibraryEntryResponse {
  created: boolean;
  entry: LibraryEntryItem;
}

export interface HighlightMatchItem {
  highlightId: string;
  blockId: string;
  blockOrder: number;
  startOffset: number;
  endOffset: number;
  selectedText: string;
  inlineMemo: string | null;
}

export interface LibrarySearchItem extends LibraryEntryItem {
  categoryId: string | null;
  categoryName: string | null;
  categoryColorHex: string | null;
  matchedInTitle: boolean;
  matches: HighlightMatchItem[];
}

export interface LibrarySearchResponse {
  items: LibrarySearchItem[];
  nextCursor: string | null;
  hasNext: boolean;
}

export interface NoteItem {
  id: string;
  articleId: string | null;
  articleTitle: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryColorHex: string | null;
  noteType: NoteType;
  title: string;
  contentMd: string;
  recordedDate: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ArticleSummaryNoteResponse {
  note: NoteItem | null;
}

export interface CalendarActivityItem {
  id: string;
  activityDate: string;
  activityType: ActivityType;
  targetType: ActivityTargetType;
  targetId: string;
  targetTitle: string;
  categoryId: string | null;
  categoryName: string | null;
  categoryColorHex: string | null;
  createdAt: string;
}

export interface CalendarDaySummary {
  date: string;
  totalCount: number;
  countsByType: Partial<Record<ActivityType, number>>;
  activities: CalendarActivityItem[];
}

export interface CalendarResponse {
  month: string;
  activeDays: number;
  totalActivities: number;
  days: CalendarDaySummary[];
}

export interface CreateCuratedArticleRequest {
  title: string;
  subtitle?: string | null;
  defaultCategoryName: string;
  status?: "DRAFT" | "SCHEDULED" | "PUBLISHED";
  publishDate?: string | null;
  estimatedReadMinutes?: number;
  blocks: Array<{ blockType: BlockType; contentText: string }>;
  keyTakeaways?: string[];
  reflectionPrompts?: string[];
  relatedResources?: RelatedResource[];
}

export interface CreateCuratedArticleResponse {
  id: string;
  title: string;
  defaultCategoryName: string;
  status: "DRAFT" | "SCHEDULED" | "PUBLISHED" | "ARCHIVED";
  publishDate: string | null;
  estimatedReadMinutes: number;
  blockCount: number;
}
