package com.insightlog.global.error;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

/**
 * REST API 명세({@code docs/API_SPEC.md})에 정의된 표준 에러 코드와 HTTP 상태 매핑 열거형.
 */
@Getter
@RequiredArgsConstructor
public enum ErrorCode {

    VALIDATION_ERROR(HttpStatus.BAD_REQUEST, "요청 값이 올바르지 않습니다.", false),
    BLOCK_ARTICLE_MISMATCH(HttpStatus.BAD_REQUEST, "요청한 문단이 해당 아티클에 속하지 않습니다.", false),
    INVALID_OFFSET_RANGE(HttpStatus.BAD_REQUEST, "선택 범위가 문단 길이를 벗어났습니다.", false),
    SURROGATE_BOUNDARY_VIOLATION(HttpStatus.BAD_REQUEST, "문자 경계(UTF-16 서로게이트 쌍)를 분할할 수 없습니다.", false),
    SELECTED_TEXT_MISMATCH(HttpStatus.BAD_REQUEST, "선택한 텍스트가 원문 위치의 내용과 일치하지 않습니다.", false),
    INVALID_CURSOR(HttpStatus.BAD_REQUEST, "잘못된 페이지 커서 형식입니다.", false),
    INVALID_URL(HttpStatus.BAD_REQUEST, "유효한 http 또는 https URL이 아닙니다.", false),

    ARTICLE_NOT_FOUND(HttpStatus.NOT_FOUND, "아티클을 찾을 수 없습니다.", false),
    BLOCK_NOT_FOUND(HttpStatus.NOT_FOUND, "문단 블록을 찾을 수 없습니다.", false),
    HIGHLIGHT_NOT_FOUND(HttpStatus.NOT_FOUND, "하이라이트를 찾을 수 없습니다.", false),
    LIBRARY_ENTRY_NOT_FOUND(HttpStatus.NOT_FOUND, "서재 항목을 찾을 수 없습니다.", false),
    CATEGORY_NOT_FOUND(HttpStatus.NOT_FOUND, "카테고리를 찾을 수 없습니다.", false),
    NOTE_NOT_FOUND(HttpStatus.NOT_FOUND, "노트를 찾을 수 없습니다.", false),

    HIGHLIGHT_OVERLAP(HttpStatus.CONFLICT, "이미 표시된 구절과 범위가 겹칩니다.", false),
    HIGHLIGHT_CLIENT_KEY_CONFLICT(HttpStatus.CONFLICT, "동일한 요청 키로 다른 내용의 하이라이트가 이미 등록되었습니다.", false),
    LIBRARY_ENTRY_ALREADY_READER(HttpStatus.CONFLICT, "이미 리더 항목으로 승격된 서재 항목입니다.", false),
    CATEGORY_NAME_DUPLICATE(HttpStatus.CONFLICT, "이미 존재하는 카테고리 이름입니다.", false),
    ARTICLE_PUBLISH_DATE_DUPLICATE(HttpStatus.CONFLICT, "해당 발행일과 분야에 이미 등록된 아티클이 있습니다.", false),

    HIGHLIGHT_VERSION_CONFLICT(HttpStatus.PRECONDITION_FAILED, "다른 창에서 이미 수정된 주석입니다. 최신 내용을 확인해 주세요.", false),
    NOTE_VERSION_CONFLICT(HttpStatus.PRECONDITION_FAILED, "다른 창에서 이미 수정된 노트입니다. 최신 내용을 확인해 주세요.", false),

    URL_FETCH_TOO_LARGE(HttpStatus.PAYLOAD_TOO_LARGE, "외부 문서 크기가 허용 한도(2MiB)를 초과했습니다.", false),

    URL_NOT_ALLOWED_SSRF(HttpStatus.UNPROCESSABLE_ENTITY, "허용되지 않은 주소입니다.", false),
    URL_EXTRACT_FAILED(HttpStatus.UNPROCESSABLE_ENTITY, "외부 문서 본문을 추출하지 못했습니다.", true),

    IF_MATCH_REQUIRED(HttpStatus.PRECONDITION_REQUIRED, "수정을 위해 If-Match 헤더가 필요합니다.", false),

    URL_FETCH_TIMEOUT(HttpStatus.GATEWAY_TIMEOUT, "외부 문서 요청 시간이 초과되었습니다.", true),

    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "일시적인 서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.", true);

    private final HttpStatus status;
    private final String defaultMessage;
    private final boolean retryable;
}
