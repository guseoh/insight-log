package com.insightlog.domain.highlight.dto;

/**
 * 하이라이트 주석 수정 또는 주석 제거 요청 DTO({@code PATCH /api/v1/highlights/{highlightId}}).
 * {@code inlineMemo}가 {@code null}이거나 공백이면 형광펜 표시를 유지한 채 주석만 제거한다.
 */
public record UpdateHighlightMemoRequest(
        String inlineMemo
) {
}
