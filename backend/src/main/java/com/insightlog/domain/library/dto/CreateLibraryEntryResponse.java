package com.insightlog.domain.library.dto;

/**
 * 서재 항목 등록 응답 DTO({@code POST /api/v1/library/entries}).
 */
public record CreateLibraryEntryResponse(
        boolean created,
        LibraryEntryItem entry
) {
}
