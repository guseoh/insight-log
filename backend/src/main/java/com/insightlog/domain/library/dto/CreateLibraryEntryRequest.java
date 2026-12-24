package com.insightlog.domain.library.dto;

import jakarta.validation.constraints.NotNull;

/**
 * 서재 항목 등록 요청 DTO({@code POST /api/v1/library/entries}).
 * {@code mode} 값에 따라 {@code SEED}는 {@code articleId}, {@code URL}/{@code LINK}는 {@code url}을 사용한다.
 */
public record CreateLibraryEntryRequest(
        @NotNull(message = "mode는 필수입니다.")
        CreateLibraryEntryMode mode,
        Long articleId,
        String url,
        String title
) {
}
