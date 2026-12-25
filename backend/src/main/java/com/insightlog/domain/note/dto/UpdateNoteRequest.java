package com.insightlog.domain.note.dto;

import com.fasterxml.jackson.annotation.JsonSetter;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/**
 * 노트 부분 수정 요청 DTO({@code PATCH /api/v1/notes/{noteId}}).
 * JSON 키의 명시적 존재 여부({@code categoryIdPresent})를 추적하여 키 생략 시 기존 카테고리를 보존하고,
 * {@code "categoryId": null} 명시 시 카테고리 연결만 해제한다.
 */
@Getter
@NoArgsConstructor
public class UpdateNoteRequest {

    private String title;
    private String contentMd;
    private Long categoryId;
    private boolean categoryIdPresent;
    private LocalDate recordedDate;

    @JsonSetter("categoryId")
    public void setCategoryId(Long categoryId) {
        this.categoryId = categoryId;
        this.categoryIdPresent = true;
    }

    @JsonSetter("title")
    public void setTitle(String title) {
        this.title = title;
    }

    @JsonSetter("contentMd")
    public void setContentMd(String contentMd) {
        this.contentMd = contentMd;
    }

    @JsonSetter("recordedDate")
    public void setRecordedDate(LocalDate recordedDate) {
        this.recordedDate = recordedDate;
    }
}
