package com.insightlog.domain.library.dto;

import com.insightlog.domain.library.entity.EntryKind;
import com.insightlog.global.json.Json;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * 서재 목록·통합 검색 응답의 글당 1카드 DTO.
 */
public record LibrarySearchItem(
        @Json Long entryId,
        EntryKind entryKind,
        @Json Long articleId,
        String title,
        String defaultCategoryName,
        @Json Long categoryId,
        String categoryName,
        String categoryColorHex,
        String sourceUrl,
        String sourceAuthor,
        String sourcePublishedAt,
        OffsetDateTime lastActivityAt,
        long highlightCount,
        @Json Long lastBlockId,
        boolean matchedInTitle,
        List<HighlightMatchItem> matches
) {
}
