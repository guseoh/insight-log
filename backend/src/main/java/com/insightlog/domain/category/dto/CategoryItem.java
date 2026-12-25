package com.insightlog.domain.category.dto;

import com.insightlog.domain.category.entity.Category;
import com.insightlog.global.json.Json;

/**
 * 커스텀 카테고리 응답 DTO.
 */
public record CategoryItem(
        @Json Long id,
        String name,
        String colorHex,
        int sortOrder
) {

    public static CategoryItem from(Category category) {
        return new CategoryItem(
                category.getId(),
                category.getName(),
                category.getColorHex(),
                category.getSortOrder()
        );
    }
}
