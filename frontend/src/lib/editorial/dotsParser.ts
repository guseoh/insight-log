/**
 * Dots(ChatGPT/OpenAI) 데일리 교양 칼럼 원문 텍스트를
 * InsightLog 큐레이션 아티클 요청({@code POST /api/v1/admin/articles}) 구조로 변환하는 파서 모듈.
 */

import type { BlockType, CreateCuratedArticleRequest, RelatedResource } from "@/lib/api/types";

export interface ParsedDotsArticle {
  title: string;
  subtitle: string | null;
  defaultCategoryName: string;
  publishDate: string;
  blocks: Array<{ blockType: BlockType; contentText: string }>;
  keyTakeaways: string[];
  reflectionPrompts: string[];
  relatedResources: RelatedResource[];
}

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "fbclid",
  "gclid",
]);

/**
 * URL에서 트래킹 쿼리 파라미터(utm_source=chatgpt.com 등)를 제거해 정규화한다.
 */
export function cleanTrackingUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (host === "example.com" || host.endsWith(".example.com") || host === "example.tistory.com") {
      return null;
    }
    for (const key of Array.from(parsed.searchParams.keys())) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function todayKstIso(): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function parseDateFromHeader(line: string, fallbackDate: string): string | null {
  const isoMatch = line.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  }
  const fullKrMatch = line.match(/(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/);
  if (fullKrMatch) {
    return `${fullKrMatch[1]}-${fullKrMatch[2].padStart(2, "0")}-${fullKrMatch[3].padStart(2, "0")}`;
  }
  const mdKrMatch = line.match(/(\d{1,2})월\s*(\d{1,2})일/);
  if (mdKrMatch) {
    const year = fallbackDate.slice(0, 4);
    return `${year}-${mdKrMatch[1].padStart(2, "0")}-${mdKrMatch[2].padStart(2, "0")}`;
  }
  return null;
}

function stripInlineLinksAndBold(line: string): string {
  return line
    .replace(/\s*\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .trim();
}

function isHeaderMetaLine(line: string): boolean {
  return /^(?:매일\s*읽는|데일리|오늘의).*?(?:\d{1,2}월\s*\d{1,2}일|\d{4}-\d{2}-\d{2})/.test(line);
}

function isReferenceSectionHeading(line: string): boolean {
  return /^(?:#{1,3}\s*)?(?:같이\s*읽을\s*자료|참고\s*자료|더\s*읽을\s*자료)\s*$/.test(line);
}

function isConclusionHeading(line: string): boolean {
  return /^(?:#{1,3}\s*)?(?:마무리|결론|맺으며)\s*$/.test(line);
}

/**
 * Dots 데일리 교양 칼럼 텍스트를 InsightLog 아티클 구조로 파싱한다.
 */
export function parseDotsColumnText(rawText: string, fallbackDate = todayKstIso()): ParsedDotsArticle | null {
  const lines = rawText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) return null;

  let cursor = 0;
  let publishDate = fallbackDate;

  if (isHeaderMetaLine(lines[0])) {
    const extracted = parseDateFromHeader(lines[0], fallbackDate);
    if (extracted) publishDate = extracted;
    cursor = 1;
  }

  if (cursor >= lines.length) return null;
  const title = lines[cursor].replace(/^#{1,3}\s*/, "").trim().slice(0, 200);
  cursor += 1;

  const blocks: Array<{ blockType: BlockType; contentText: string }> = [];
  const categories: string[] = [];
  const keyTakeaways: string[] = [];
  const relatedResources: RelatedResource[] = [];

  let inReferences = false;
  let inConclusion = false;
  let subtitle: string | null = null;

  for (let i = cursor; i < lines.length; i += 1) {
    const line = lines[i];

    if (isReferenceSectionHeading(line)) {
      if (inConclusion && blocks.length > 0) {
        const last = blocks[blocks.length - 1];
        if (last.blockType === "PARAGRAPH" && last.contentText.length <= 180) {
          last.blockType = "QUOTE";
        }
      }
      inReferences = true;
      inConclusion = false;
      continue;
    }

    if (inReferences) {
      const refMatch = line.match(/^(?:[-*]\s*)?\[([^\]]+)\]\((https?:\/\/[^)]+)\)\s*[:：-]?\s*(.*)$/);
      if (refMatch) {
        const cleanedUrl = cleanTrackingUrl(refMatch[2]);
        relatedResources.push({
          type: "EXPERT_ARTICLE",
          title: refMatch[1].trim(),
          url: cleanedUrl,
          author: null,
          reason: refMatch[3].trim() || "함께 읽어볼 참고 자료",
        });
      }
      continue;
    }

    if (isConclusionHeading(line)) {
      inConclusion = true;
      blocks.push({ blockType: "HEADING", contentText: line.replace(/^#{1,3}\s*/, "").trim() });
      continue;
    }

    // "1. 심리학 | 앵커링 효과: 처음 본 숫자가 판단을 바꾼다" 패턴
    const numberedSection = line.match(/^(?:#{1,3}\s*)?\d+\.\s*([^|]+)\|\s*(.+)$/);
    if (numberedSection) {
      const cat = numberedSection[1].trim();
      const headingText = numberedSection[2].trim();
      if (cat && !categories.includes(cat)) categories.push(cat);
      keyTakeaways.push(headingText);
      blocks.push({ blockType: "HEADING", contentText: `${cat} · ${headingText}` });
      continue;
    }

    // 일반 마크다운 소제목
    const mdHeading = line.match(/^#{1,3}\s+(.+)$/);
    if (mdHeading) {
      blocks.push({ blockType: "HEADING", contentText: mdHeading[1].trim() });
      continue;
    }

    // 마크다운 이미지 블록 (![캡션](https://...))
    const mdImage = line.match(/^!\[([^\]]*)\]\((https?:\/\/[^)]+)\)$/);
    if (mdImage) {
      const cleanedImgUrl = cleanTrackingUrl(mdImage[2]);
      if (cleanedImgUrl) {
        blocks.push({
          blockType: "IMAGE",
          contentText: `![${mdImage[1].trim()}](${cleanedImgUrl})`,
        });
      }
      continue;
    }

    const cleanedParagraph = stripInlineLinksAndBold(line);
    if (!cleanedParagraph) continue;

    if (!subtitle && blocks.length === 0) {
      subtitle = cleanedParagraph.slice(0, 280);
    }

    blocks.push({ blockType: "PARAGRAPH", contentText: cleanedParagraph });
  }

  // 마무리 마지막 문장이 짧고 핵심적이면 QUOTE 블록으로 강조
  if (inConclusion && blocks.length > 0) {
    const last = blocks[blocks.length - 1];
    if (last.blockType === "PARAGRAPH" && last.contentText.length <= 180) {
      last.blockType = "QUOTE";
    }
  }

  if (blocks.length === 0) return null;

  const defaultCategoryName =
    categories.length === 0
      ? "교양"
      : categories.length === 1
        ? categories[0].slice(0, 50)
        : `${categories[0]} · ${categories[1]}`.slice(0, 50);

  return {
    title,
    subtitle,
    defaultCategoryName,
    publishDate,
    blocks,
    keyTakeaways: keyTakeaways.slice(0, 6),
    reflectionPrompts: [
      `‘${title}’에서 오늘 가장 새롭게 다가온 관점은 무엇인가요?`,
      "이 글의 개념을 최근 나의 판단이나 경험에 대입해 본다면 어떤 장면이 떠오르나요?",
    ],
    relatedResources,
  };
}

/**
 * 파싱 결과를 백엔드 {@code POST /api/v1/admin/articles} 페이로드로 변환한다.
 */
export function toCuratedArticleRequest(
  parsed: ParsedDotsArticle,
  overrides?: {
    title?: string;
    defaultCategoryName?: string;
    publishDate?: string;
    status?: "DRAFT" | "PUBLISHED";
  },
): CreateCuratedArticleRequest {
  return {
    title: (overrides?.title ?? parsed.title).trim(),
    subtitle: parsed.subtitle,
    defaultCategoryName: (overrides?.defaultCategoryName ?? parsed.defaultCategoryName).trim() || "교양",
    status: overrides?.status ?? "PUBLISHED",
    publishDate: overrides?.publishDate ?? parsed.publishDate,
    blocks: parsed.blocks,
    keyTakeaways: parsed.keyTakeaways,
    reflectionPrompts: parsed.reflectionPrompts,
    relatedResources: parsed.relatedResources,
  };
}
