package com.insightlog.domain.library.dto;

import com.insightlog.domain.library.entity.EntryKind;
import com.insightlog.global.json.Json;

import java.time.OffsetDateTime;

/**
 * 서재 항목 단건 요약 DTO.
 */
public record LibraryEntryItem(
        @Json Long entryId,
        EntryKind entryKind,
        @Json Long articleId,
        String title,
        String defaultCategoryName,
        String sourceUrl,
        String sourceAuthor,
        String sourcePublishedAt,
        OffsetDateTime lastActivityAt,
        long highlightCount,
        @Json Long lastBlockId
) {
}
