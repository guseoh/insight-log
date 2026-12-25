package com.insightlog.domain.article.dto;

import com.insightlog.global.json.Json;

/**
 * 아티클 커스텀 카테고리 지정·해제 응답 DTO.
 */
public record ArticleCategoryResponse(
        @Json Long articleId,
        @Json Long categoryId
) {
}
