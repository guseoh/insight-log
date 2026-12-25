package com.insightlog.domain.article.dto;

import com.insightlog.domain.article.entity.ArticleStatus;
import com.insightlog.global.json.Json;

import java.time.LocalDate;

/**
 * 데일리 큐레이션 아티클 생성·발행 응답 DTO.
 */
public record CreateCuratedArticleResponse(
        @Json Long id,
        String title,
        String defaultCategoryName,
        ArticleStatus status,
        LocalDate publishDate,
        int estimatedReadMinutes,
        int blockCount
) {
}
