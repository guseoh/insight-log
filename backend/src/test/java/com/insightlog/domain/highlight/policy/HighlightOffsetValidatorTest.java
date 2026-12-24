package com.insightlog.domain.highlight.policy;

import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * {@link HighlightOffsetValidator}의 UTF-16 오프셋, 서로게이트 경계, 원문 일치, 주석 정규화 규칙을 검증하는 단위 테스트.
 */
class HighlightOffsetValidatorTest {

    private final HighlightOffsetValidator validator = new HighlightOffsetValidator();

    @Test
    void acceptsKoreanEnglishAndEmojiOnValidUtf16Boundaries() {
        String text = "철학 😀 Insight";
        assertThatCode(() -> validator.validate(text, 3, 5, "😀"))
                .doesNotThrowAnyException();
        assertThatCode(() -> validator.validate(text, 6, 13, "Insight"))
                .doesNotThrowAnyException();
    }

    @Test
    void rejectsOutOfRangeOrEmptyOffsets() {
        String text = "매몰비용";
        assertThatThrownBy(() -> validator.validate(text, -1, 2, "매몰"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_OFFSET_RANGE);

        assertThatThrownBy(() -> validator.validate(text, 2, 2, ""))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_OFFSET_RANGE);

        assertThatThrownBy(() -> validator.validate(text, 0, 10, "매몰비용"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_OFFSET_RANGE);
    }

    @Test
    void rejectsSplitUtf16SurrogatePair() {
        String text = "A😀B";
        // high surrogate = index 1, low surrogate = index 2
        assertThatThrownBy(() -> validator.validate(text, 1, 2, text.substring(1, 2)))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.SURROGATE_BOUNDARY_VIOLATION);

        assertThatThrownBy(() -> validator.validate(text, 2, 4, text.substring(2, 4)))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.SURROGATE_BOUNDARY_VIOLATION);
    }

    @Test
    void rejectsMismatchedSelectedText() {
        String text = "반면 매몰비용은 회수할 수 없다.";
        assertThatThrownBy(() -> validator.validate(text, 3, 7, "기회비용"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.SELECTED_TEXT_MISMATCH);
    }

    @Test
    void normalizesMemoAndEnforcesMaxLength() {
        assertThat(validator.normalizeMemo(null)).isNull();
        assertThat(validator.normalizeMemo("   \t\n  ")).isNull();
        assertThat(validator.normalizeMemo("  짧은 메모  ")).isEqualTo("짧은 메모");

        String exact = "가".repeat(HighlightOffsetValidator.MAX_MEMO_LENGTH);
        assertThat(validator.normalizeMemo(exact)).hasSize(1000);

        String tooLong = "가".repeat(HighlightOffsetValidator.MAX_MEMO_LENGTH + 1);
        assertThatThrownBy(() -> validator.normalizeMemo(tooLong))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.VALIDATION_ERROR);
    }
}
