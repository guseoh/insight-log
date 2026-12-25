package com.insightlog.domain.category.dto;

import jakarta.validation.constraints.Pattern;

/**
 * 커스텀 카테고리 부분 수정 요청 DTO({@code PATCH /api/v1/categories/{categoryId}}).
 */
public record UpdateCategoryRequest(
        String name,

        @Pattern(regexp = "^#[0-9A-Fa-f]{6}$", message = "색상 코드는 #RRGGBB 형식이어야 합니다.")
        String colorHex,

        Integer sortOrder
) {
}
