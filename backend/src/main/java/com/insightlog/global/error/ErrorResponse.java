package com.insightlog.global.error;

import java.util.Collections;
import java.util.Map;

/**
 * 모든 4xx/5xx API 응답에 사용되는 통일 에러 응답 DTO.
 */
public record ErrorResponse(
        String code,
        String message,
        Map<String, Object> details,
        boolean retryable
) {
    public static ErrorResponse of(ErrorCode errorCode) {
        return new ErrorResponse(
                errorCode.name(),
                errorCode.getDefaultMessage(),
                Collections.emptyMap(),
                errorCode.isRetryable()
        );
    }

    public static ErrorResponse of(ErrorCode errorCode, String message, Map<String, Object> details) {
        return new ErrorResponse(
                errorCode.name(),
                message,
                details == null ? Collections.emptyMap() : details,
                errorCode.isRetryable()
        );
    }
}
