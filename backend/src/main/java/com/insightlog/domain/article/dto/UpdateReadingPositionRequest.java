package com.insightlog.domain.article.dto;

import com.insightlog.global.json.Json;
import jakarta.validation.constraints.NotNull;

/**
 * 마지막 읽기 문단 위치 저장 요청 DTO({@code PUT /api/v1/articles/{articleId}/reading-position}).
 */
public record UpdateReadingPositionRequest(
        @NotNull(message = "blockId는 필수입니다.")
        Long blockId
) {

    /**
     * 마지막 읽기 문단 위치 저장 응답 DTO.
     */
    public record ReadingPositionResponse(
            @Json Long articleId,
            @Json Long lastBlockId,
            java.time.OffsetDateTime lastReadAt
    ) {
    }
}
