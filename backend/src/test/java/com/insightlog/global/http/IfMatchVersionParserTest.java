package com.insightlog.global.http;

import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * {@link IfMatchVersionParser}의 필수/선택 헤더 파싱 및 ETag 포맷팅 규칙을 검증하는 단위 테스트.
 */
class IfMatchVersionParserTest {

    private final IfMatchVersionParser parser = new IfMatchVersionParser();

    @Test
    void parsesValidEtagFormats() {
        assertThat(parser.parseRequired("\"1\"")).isEqualTo(1L);
        assertThat(parser.parseRequired("W/\"2\"")).isEqualTo(2L);
        assertThat(parser.parseRequired(" 3 ")).isEqualTo(3L);
        assertThat(parser.formatEtag(4L)).isEqualTo("\"4\"");
    }

    @Test
    void rejectsMissingRequiredHeader() {
        assertThatThrownBy(() -> parser.parseRequired(null))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.IF_MATCH_REQUIRED);

        assertThatThrownBy(() -> parser.parseRequired("   "))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.IF_MATCH_REQUIRED);
    }

    @Test
    void returnsEmptyForMissingOptionalHeader() {
        assertThat(parser.parseOptional(null)).isEmpty();
        assertThat(parser.parseOptional("")).isEmpty();
        assertThat(parser.parseOptional("\"5\"")).contains(5L);
    }

    @Test
    void rejectsWildcardZeroNegativeAndNonNumericHeaders() {
        for (String bad : new String[]{"*", "\"0\"", "-1", "abc", "\"\""}) {
            assertThatThrownBy(() -> parser.parseRequired(bad))
                    .isInstanceOf(BusinessException.class)
                    .extracting("errorCode").isEqualTo(ErrorCode.VALIDATION_ERROR);
        }
    }
}
