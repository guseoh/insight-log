package com.insightlog.domain.library.dto;

/**
 * 서재 항목 등록 API({@code POST /api/v1/library/entries})의 생성 모드 열거형.
 */
public enum CreateLibraryEntryMode {
    SEED,
    URL,
    LINK
}
