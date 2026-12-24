package com.insightlog.domain.library.dto;

/**
 * 서재 목록·검색 API({@code GET /api/v1/library/entries})의 유형 필터 열거형.
 */
public enum LibraryEntryKindFilter {
    ALL,
    READER,
    LINK
}
