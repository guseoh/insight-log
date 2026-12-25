package com.insightlog.domain.article.dto;

/**
 * 아티클 커스텀 카테고리 지정·해제 요청 DTO({@code PUT /api/v1/articles/{articleId}/category}).
 */
public record AssignArticleCategoryRequest(
        Long categoryId
) {
}
