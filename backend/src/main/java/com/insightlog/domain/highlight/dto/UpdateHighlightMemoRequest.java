package com.insightlog.domain.highlight.dto;

import com.fasterxml.jackson.annotation.JsonSetter;
import com.insightlog.domain.highlight.entity.HighlightColor;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * 하이라이트 주석 수정·제거 및 색상 변경 요청 DTO({@code PATCH /api/v1/highlights/{highlightId}}).
 * JSON 키의 명시적 존재 여부({@code inlineMemoPresent})를 추적하므로 {@code {"colorCode":"GREEN"}} 요청은 기존 주석을 보존하고,
 * {@code {"inlineMemo":null}} 요청은 형광펜 표시와 색상을 유지한 채 주석만 제거한다.
 */
@Getter
@NoArgsConstructor
public class UpdateHighlightMemoRequest {

    private String inlineMemo;
    private boolean inlineMemoPresent;
    private HighlightColor colorCode;

    public UpdateHighlightMemoRequest(String inlineMemo) {
        setInlineMemo(inlineMemo);
    }

    public UpdateHighlightMemoRequest(String inlineMemo, boolean inlineMemoPresent, HighlightColor colorCode) {
        this.inlineMemo = inlineMemo;
        this.inlineMemoPresent = inlineMemoPresent;
        this.colorCode = colorCode;
    }

    @JsonSetter("inlineMemo")
    public void setInlineMemo(String inlineMemo) {
        this.inlineMemo = inlineMemo;
        this.inlineMemoPresent = true;
    }

    @JsonSetter("colorCode")
    public void setColorCode(HighlightColor colorCode) {
        this.colorCode = colorCode;
    }
}
