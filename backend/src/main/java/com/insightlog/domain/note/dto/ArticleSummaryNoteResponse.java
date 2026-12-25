package com.insightlog.domain.note.dto;

/**
 * 아티클 요약 노트 조회 응답 DTO({@code GET /api/v1/articles/{articleId}/summary}).
 * 요약이 아직 작성되지 않은 경우 {@code note}는 {@code null}로 반환된다.
 */
public record ArticleSummaryNoteResponse(
        NoteItem note
) {
}
