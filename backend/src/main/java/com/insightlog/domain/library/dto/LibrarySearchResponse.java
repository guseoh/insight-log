package com.insightlog.domain.library.dto;

import java.util.List;

/**
 * 서재 목록·통합 검색 커서 페이징 응답 DTO({@code GET /api/v1/library/entries}).
 */
public record LibrarySearchResponse(
        List<LibrarySearchItem> items,
        String nextCursor,
        boolean hasNext
) {
}
