package com.insightlog.domain.library.dto;

import com.insightlog.global.json.Json;

/**
 * 서재 통합 검색 카드 내부에 원문 순서로 포함되는 일치 하이라이트 발췌 DTO.
 */
public record HighlightMatchItem(
        @Json Long highlightId,
        @Json Long blockId,
        int blockOrder,
        int startOffset,
        int endOffset,
        String selectedText,
        String inlineMemo
) {
}
