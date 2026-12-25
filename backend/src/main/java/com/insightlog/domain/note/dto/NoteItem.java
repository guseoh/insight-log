package com.insightlog.domain.note.dto;

import com.insightlog.domain.note.entity.NoteType;
import com.insightlog.global.json.Json;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/**
 * 통합 노트 응답 DTO.
 */
public record NoteItem(
        @Json Long id,
        @Json Long articleId,
        String articleTitle,
        @Json Long categoryId,
        String categoryName,
        String categoryColorHex,
        NoteType noteType,
        String title,
        String contentMd,
        LocalDate recordedDate,
        long version,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
}
