package com.insightlog.domain.note.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * 아티클 요약 노트 생성·수정(Upsert) 요청 DTO({@code PUT /api/v1/articles/{articleId}/summary}).
 */
public record UpsertArticleSummaryRequest(
        String title,

        @NotBlank(message = "요약 본문은 필수입니다.")
        String contentMd
) {
}
