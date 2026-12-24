package com.insightlog.domain.highlight.policy;

import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * DB에 의존하지 않고 하이라이트의 UTF-16 오프셋 범위, 서로게이트 쌍 경계, 원문 일치 여부,
 * 그리고 인라인 주석 길이·공백 정규화를 검증하는 순수 도메인 정책 클래스.
 */
@Component
public class HighlightOffsetValidator {

    public static final int MAX_MEMO_LENGTH = 1000;

    /**
     * 문단 본문 기준으로 하이라이트 오프셋 범위와 선택 텍스트 정합성을 검증한다.
     *
     * @param contentText 문단 원문 텍스트
     * @param startOffset UTF-16 시작 오프셋(포함)
     * @param endOffset UTF-16 종료 오프셋(제외)
     * @param selectedText 클라이언트가 전달한 선택 텍스트
     */
    public void validate(String contentText, int startOffset, int endOffset, String selectedText) {
        int textLength = contentText.length();
        if (startOffset < 0 || endOffset <= startOffset || endOffset > textLength) {
            throw new BusinessException(
                    ErrorCode.INVALID_OFFSET_RANGE,
                    Map.of("startOffset", startOffset, "endOffset", endOffset, "contentLength", textLength)
            );
        }
        if (Character.isLowSurrogate(contentText.charAt(startOffset))
                || Character.isHighSurrogate(contentText.charAt(endOffset - 1))) {
            throw new BusinessException(
                    ErrorCode.SURROGATE_BOUNDARY_VIOLATION,
                    Map.of("startOffset", startOffset, "endOffset", endOffset)
            );
        }
        String actual = contentText.substring(startOffset, endOffset);
        if (!actual.equals(selectedText)) {
            throw new BusinessException(
                    ErrorCode.SELECTED_TEXT_MISMATCH,
                    Map.of("startOffset", startOffset, "endOffset", endOffset)
            );
        }
    }

    /**
     * 주석 입력값을 trim 정규화하고 빈 문자열을 {@code null}로 변환하며 최대 길이(1,000자)를 검증한다.
     *
     * @param rawMemo 원본 주석 입력(null 허용)
     * @return 정규화된 주석 또는 {@code null}
     */
    public String normalizeMemo(String rawMemo) {
        if (rawMemo == null) {
            return null;
        }
        String trimmed = rawMemo.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        if (trimmed.length() > MAX_MEMO_LENGTH) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "주석은 최대 " + MAX_MEMO_LENGTH + "자까지 작성할 수 있습니다.",
                    Map.of("inlineMemoLength", trimmed.length(), "maxLength", MAX_MEMO_LENGTH)
            );
        }
        return trimmed;
    }
}
