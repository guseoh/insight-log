package com.insightlog.domain.article.dto;

import com.insightlog.domain.article.entity.ArticleSourceType;
import com.insightlog.domain.article.entity.BlockType;
import com.insightlog.domain.article.entity.ReadingStatus;
import com.insightlog.domain.article.entity.RelatedResource;
import com.insightlog.domain.highlight.entity.HighlightColor;
import com.insightlog.domain.library.entity.EntryKind;
import com.insightlog.global.json.Json;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * 리더 화면({@code GET /api/v1/articles/{articleId}})의 통합 응답 DTO.
 */
public record ArticleDetailResponse(
        ArticleSummary article,
        List<BlockItem> blocks,
        LibraryEntrySummary libraryEntry,
        ReadingStateSummary readingState,
        List<HighlightItem> highlights
) {

    /**
     * 리더 상단·하단에 표시되는 아티클 메타데이터 DTO.
     */
    public record ArticleSummary(
            @Json Long id,
            String title,
            String subtitle,
            String defaultCategoryName,
            ArticleSourceType sourceType,
            LocalDate publishDate,
            int estimatedReadMinutes,
            List<String> keyTakeaways,
            List<String> reflectionPrompts,
            List<RelatedResource> relatedResources
    ) {
    }

    /**
     * 문단 순서대로 정렬된 불변 본문 블록 DTO.
     */
    public record BlockItem(
            @Json Long id,
            int blockOrder,
            BlockType blockType,
            String contentText
    ) {
    }

    /**
     * 해당 글이 사용자의 서재에 연결되어 있을 때 반환되는 요약 DTO.
     */
    public record LibraryEntrySummary(
            @Json Long id,
            EntryKind entryKind,
            String sourceUrl,
            String sourceAuthor,
            String sourcePublishedAt,
            OffsetDateTime lastActivityAt
    ) {
    }

    /**
     * 사용자의 마지막 읽기 위치 및 상태 DTO.
     */
    public record ReadingStateSummary(
            @Json Long categoryId,
            @Json Long lastBlockId,
            ReadingStatus readingStatus,
            OffsetDateTime lastReadAt,
            OffsetDateTime completedAt
    ) {
    }

    /**
     * 리더 본문에 렌더링되는 하이라이트 및 주석 DTO.
     */
    public record HighlightItem(
            @Json Long id,
            @Json Long blockId,
            String clientKey,
            int startOffset,
            int endOffset,
            String selectedText,
            HighlightColor colorCode,
            String inlineMemo,
            long version,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt
    ) {
    }
}
