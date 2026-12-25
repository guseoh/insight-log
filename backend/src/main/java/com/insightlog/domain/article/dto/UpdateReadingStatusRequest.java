package com.insightlog.domain.article.dto;

import com.insightlog.domain.article.entity.ReadingStatus;
import jakarta.validation.constraints.NotNull;

/**
 * 아티클 읽기 상태(진행 중/완독) 전환 요청 DTO({@code PUT /api/v1/articles/{articleId}/reading-status}).
 */
public record UpdateReadingStatusRequest(
        @NotNull(message = "readingStatus는 필수입니다.")
        ReadingStatus readingStatus
) {
}
