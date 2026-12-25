package com.insightlog.domain.note.dto;

import jakarta.validation.constraints.NotBlank;

import java.time.LocalDate;

/**
 * 독립 직접 메모 생성 요청 DTO({@code POST /api/v1/notes}).
 */
public record CreateDirectMemoRequest(
        @NotBlank(message = "제목은 필수입니다.")
        String title,

        @NotBlank(message = "본문은 필수입니다.")
        String contentMd,

        Long categoryId,

        LocalDate recordedDate
) {
}
