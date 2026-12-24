package com.insightlog.domain.home.dto;

import com.insightlog.global.json.Json;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * 홈 화면({@code GET /api/v1/home})의 통합 응답 DTO.
 */
public record HomeResponse(
        FeaturedArticleResponse featuredArticle,
        ResumeEntryResponse resumeEntry,
        List<RecentHighlightResponse> recentHighlights
) {

    /**
     * 홈 상단에 노출되는 대표 큐레이션 칼럼 요약 DTO.
     */
    public record FeaturedArticleResponse(
            @Json Long id,
            String title,
            String subtitle,
            String defaultCategoryName,
            int estimatedReadMinutes,
            LocalDate publishDate,
            int relatedResourceCount
    ) {
    }

    /**
     * 가장 최근에 활동한 리더 서재 항목의 이어 읽기 카드 DTO.
     */
    public record ResumeEntryResponse(
            @Json Long entryId,
            @Json Long articleId,
            String title,
            String defaultCategoryName,
            @Json Long lastBlockId,
            OffsetDateTime lastActivityAt,
            long highlightCount
    ) {
    }

    /**
     * 최근 생성된 하이라이트 및 주석 미리보기 DTO.
     */
    public record RecentHighlightResponse(
            @Json Long highlightId,
            @Json Long articleId,
            String articleTitle,
            @Json Long blockId,
            String selectedText,
            String inlineMemo,
            OffsetDateTime createdAt
    ) {
    }
}
