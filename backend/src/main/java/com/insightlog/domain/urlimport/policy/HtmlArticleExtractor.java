package com.insightlog.domain.urlimport.policy;

import com.insightlog.domain.article.entity.BlockType;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.safety.Safelist;
import org.jsoup.select.Elements;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * 수집된 HTML 문서에서 제목·작성자·발행일과 본문 문단 블록을 안전하게 추출하는 클래스.
 * HTML 태그와 스크립트를 {@link Safelist#none()}으로 완전 제거해 순수 텍스트 불변 블록으로 변환한다.
 */
@Component
public class HtmlArticleExtractor {

    private static final int MAX_TITLE_LENGTH = 200;
    private static final int MAX_AUTHOR_LENGTH = 100;
    private static final int MAX_PUBLISHED_AT_LENGTH = 50;
    private static final int MIN_TOTAL_CONTENT_CHARS = 20;
    private static final double CHARS_PER_MINUTE = 500.0;

    /**
     * HTML 본문에서 추출·정제된 아티클 결과 값 객체.
     */
    public record ExtractedArticle(
            String title,
            String author,
            String publishedAt,
            int estimatedReadMinutes,
            List<ExtractedBlock> blocks
    ) {
    }

    /**
     * 본문에서 추출된 단일 문단 블록 값 객체.
     */
    public record ExtractedBlock(
            BlockType blockType,
            String contentText
    ) {
    }

    /**
     * HTML 문자열을 파싱·정제하여 리더용 문단 블록 목록을 추출한다.
     *
     * @param html 수집된 HTML 원문
     * @param finalUrl 최종 응답 URL(상대 경로 해석 및 제목 폴백용)
     * @return 추출된 아티클 데이터
     * @throws BusinessException 본문이 비어 있거나 너무 짧은 경우 {@code 422 URL_EXTRACT_FAILED}
     */
    public ExtractedArticle extract(String html, String finalUrl) {
        if (html == null || html.isBlank()) {
            throw new BusinessException(ErrorCode.URL_EXTRACT_FAILED, "비어 있는 문서입니다.");
        }

        Document document = Jsoup.parse(html, finalUrl);
        String title = extractTitle(document, finalUrl);
        String author = extractMeta(document, "meta[name=author]", "meta[property=article:author]", "meta[property=naverblog:nickname]");
        String publishedAt = extractPublishedAt(document);

        document.select("script, style, noscript, iframe, svg, nav, footer, aside, form, button").remove();

        Element root = selectContentRoot(document);
        List<ExtractedBlock> blocks = extractBlocks(root);

        int totalChars = blocks.stream().mapToInt(block -> block.contentText().length()).sum();
        if (blocks.isEmpty() || totalChars < MIN_TOTAL_CONTENT_CHARS) {
            throw new BusinessException(
                    ErrorCode.URL_EXTRACT_FAILED,
                    "읽을 수 있는 본문 문단을 충분히 찾지 못했습니다."
            );
        }

        int estimatedMinutes = Math.max(1, (int) Math.ceil(totalChars / CHARS_PER_MINUTE));
        return new ExtractedArticle(
                truncate(title, MAX_TITLE_LENGTH),
                truncateNullable(author, MAX_AUTHOR_LENGTH),
                truncateNullable(publishedAt, MAX_PUBLISHED_AT_LENGTH),
                estimatedMinutes,
                List.copyOf(blocks)
        );
    }

    private Element selectContentRoot(Document document) {
        for (String selector : new String[]{
                ".se-main-container",
                "#postViewArea",
                "#post-view",
                "article",
                "main",
                "[role=main]"
        }) {
            Element candidate = document.selectFirst(selector);
            if (candidate != null && candidate.text().trim().length() >= MIN_TOTAL_CONTENT_CHARS) {
                return candidate;
            }
        }
        return document.body() != null ? document.body() : document;
    }

    private List<ExtractedBlock> extractBlocks(Element root) {
        List<ExtractedBlock> blocks = new ArrayList<>();
        Elements candidates = root.select("h1, h2, h3, h4, p, blockquote, li, .se-text-paragraph");

        for (Element element : candidates) {
            // 중첩된 요소(예: blockquote 안의 p, .se-text-paragraph 안의 span)의 중복 추출을 방지한다.
            if (hasCapturedAncestor(element, root)) {
                continue;
            }
            String text = sanitizeText(element.text());
            if (text.isEmpty()) {
                continue;
            }
            BlockType type = mapBlockType(element.tagName());
            blocks.add(new ExtractedBlock(type, text));
        }

        if (blocks.isEmpty()) {
            String fallback = sanitizeText(root.text());
            if (!fallback.isEmpty()) {
                blocks.add(new ExtractedBlock(BlockType.PARAGRAPH, fallback));
            }
        }
        return blocks;
    }

    private boolean hasCapturedAncestor(Element element, Element root) {
        Element parent = element.parent();
        while (parent != null && parent != root) {
            String tag = parent.tagName().toLowerCase(Locale.ROOT);
            if (tag.equals("blockquote")
                    || tag.equals("p")
                    || tag.equals("li")
                    || tag.equals("h1")
                    || tag.equals("h2")
                    || tag.equals("h3")
                    || tag.equals("h4")
                    || parent.hasClass("se-text-paragraph")) {
                return true;
            }
            parent = parent.parent();
        }
        return false;
    }

    private BlockType mapBlockType(String tagName) {
        return switch (tagName.toLowerCase(Locale.ROOT)) {
            case "h1", "h2", "h3", "h4" -> BlockType.HEADING;
            case "blockquote" -> BlockType.QUOTE;
            default -> BlockType.PARAGRAPH;
        };
    }

    private String extractTitle(Document document, String fallbackUrl) {
        String metaTitle = extractMeta(document, "meta[property=og:title]", "meta[name=title]", "meta[name=twitter:title]");
        if (metaTitle != null) {
            return metaTitle;
        }
        Element h1 = document.selectFirst("h1");
        if (h1 != null) {
            String h1Text = sanitizeText(h1.text());
            if (!h1Text.isEmpty()) {
                return h1Text;
            }
        }
        String docTitle = sanitizeText(document.title());
        if (!docTitle.isEmpty()) {
            return docTitle;
        }
        return fallbackUrl;
    }

    private String extractPublishedAt(Document document) {
        String metaDate = extractMeta(
                document,
                "meta[property=article:published_time]",
                "meta[name=date]",
                "meta[name=pubdate]"
        );
        if (metaDate != null) {
            return metaDate;
        }
        Element time = document.selectFirst("time[datetime]");
        if (time != null) {
            String dt = sanitizeText(time.attr("datetime"));
            if (!dt.isEmpty()) {
                return dt;
            }
        }
        return null;
    }

    private String extractMeta(Document document, String... selectors) {
        for (String selector : selectors) {
            Element meta = document.selectFirst(selector);
            if (meta != null) {
                String content = sanitizeText(meta.attr("content"));
                if (!content.isEmpty()) {
                    return content;
                }
            }
        }
        return null;
    }

    private String sanitizeText(String raw) {
        if (raw == null) {
            return "";
        }
        String cleaned = Jsoup.clean(raw, Safelist.none());
        return cleaned
                .replace('\u00A0', ' ')
                .replaceAll("\\s+", " ")
                .trim();
    }

    private String truncate(String value, int maxLen) {
        return value.length() > maxLen ? value.substring(0, maxLen) : value;
    }

    private String truncateNullable(String value, int maxLen) {
        if (value == null || value.isEmpty()) {
            return null;
        }
        return truncate(value, maxLen);
    }
}
