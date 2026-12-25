package com.insightlog.domain.highlight.dto;

import com.insightlog.domain.highlight.entity.HighlightColor;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * 단일 문단 하이라이트 생성 요청 DTO({@code POST /api/v1/articles/{articleId}/highlights}).
 */
public record CreateHighlightRequest(
        @NotNull(message = "blockId는 필수입니다.")
        Long blockId,

        @NotBlank(message = "clientKey는 필수입니다.")
        @Size(max = 64, message = "clientKey는 최대 64자입니다.")
        String clientKey,

        @NotNull(message = "startOffset은 필수입니다.")
        Integer startOffset,

        @NotNull(message = "endOffset은 필수입니다.")
        Integer endOffset,

        @NotBlank(message = "selectedText는 필수입니다.")
        String selectedText,

        HighlightColor colorCode,

        String inlineMemo
) {
}
