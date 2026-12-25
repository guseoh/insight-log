package com.insightlog.domain.article.dto;

import com.insightlog.domain.article.entity.ReadingStatus;
import com.insightlog.global.json.Json;

import java.time.OffsetDateTime;

/**
 * 아티클 읽기 상태 전환 응답 DTO.
 */
public record ArticleReadingStatusResponse(
        @Json Long articleId,
        ReadingStatus readingStatus,
        OffsetDateTime completedAt
) {
}
