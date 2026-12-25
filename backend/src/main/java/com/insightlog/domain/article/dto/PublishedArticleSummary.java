package com.insightlog.domain.article.dto;

import com.insightlog.global.json.Json;

import java.time.LocalDate;

/**
 * 홈 아티클 카탈로그와 빠른 검색 팔레트에 노출되는 발행 큐레이션 아티클 요약 DTO.
 */
public record PublishedArticleSummary(
        @Json Long id,
        String title,
        String subtitle,
        String defaultCategoryName,
        int estimatedReadMinutes,
        LocalDate publishDate,
        int relatedResourceCount
) {
}
