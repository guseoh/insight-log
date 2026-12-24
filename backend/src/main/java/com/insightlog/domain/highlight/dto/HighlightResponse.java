package com.insightlog.domain.highlight.dto;

import com.insightlog.domain.highlight.entity.Highlight;
import com.insightlog.domain.highlight.entity.HighlightColor;
import com.insightlog.global.common.KstTimeConverter;
import com.insightlog.global.json.Json;

import java.time.OffsetDateTime;

/**
 * 하이라이트 생성·수정 응답에 사용되는 표준 DTO.
 */
public record HighlightResponse(
        @Json Long id,
        @Json Long articleId,
        @Json Long blockId,
        String clientKey,
        int startOffset,
        int endOffset,
        String selectedText,
        HighlightColor colorCode,
        String inlineMemo,
        long version,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {

    /**
     * 영속화된 {@link Highlight} 엔티티로부터 응답 DTO를 생성한다.
     *
     * @param highlight 하이라이트 엔티티
     * @return 응답 DTO
     */
    public static HighlightResponse from(Highlight highlight) {
        return new HighlightResponse(
                highlight.getId(),
                highlight.getArticleId(),
                highlight.getBlockId(),
                highlight.getClientKey(),
                highlight.getStartOffset(),
                highlight.getEndOffset(),
                highlight.getSelectedText(),
                highlight.getColorCode(),
                highlight.getInlineMemo(),
                highlight.getVersion(),
                KstTimeConverter.toOffsetDateTime(highlight.getCreatedAt()),
                KstTimeConverter.toOffsetDateTime(highlight.getUpdatedAt())
        );
    }

    /**
     * 신규 생성 여부와 응답 DTO를 함께 전달하는 서비스 결과 레코드.
     */
    public record CreateHighlightResult(
            HighlightResponse response,
            boolean created
    ) {
    }
}
