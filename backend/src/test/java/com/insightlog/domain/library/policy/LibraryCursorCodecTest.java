package com.insightlog.domain.library.policy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.insightlog.domain.library.policy.LibraryCursorCodec.LibraryCursor;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * {@link LibraryCursorCodec}의 Base64URL 커서 인코딩·디코딩 및 예외 처리를 검증하는 단위 테스트.
 */
class LibraryCursorCodecTest {

    private final LibraryCursorCodec codec = new LibraryCursorCodec(new ObjectMapper());

    @Test
    void roundTripsKstMicrosecondCursor() {
        LocalDateTime time = LocalDateTime.of(2026, 12, 25, 9, 30, 15, 123_456_000);
        String encoded = codec.encode(time, 42L);

        assertThat(encoded).doesNotContain("=");
        LibraryCursor decoded = codec.decode(encoded);
        assertThat(decoded).isNotNull();
        assertThat(decoded.lastActivityAt()).isEqualTo(time);
        assertThat(decoded.id()).isEqualTo(42L);
    }

    @Test
    void returnsNullForEmptyCursor() {
        assertThat(codec.decode(null)).isNull();
        assertThat(codec.decode("   ")).isNull();
    }

    @Test
    void rejectsMalformedOrInvalidCursors() {
        for (String bad : new String[]{
                "not-base64!!!",
                "e30", // {}
                "eyJsYXN0QWN0aXZpdHlBdCI6ImludmFsaWQiLCJpZCI6IjEifQ", // invalid timestamp
                "eyJsYXN0QWN0aXZpdHlBdCI6IjIwMjYtMTItMjVUMDk6MDA6MDArMDk6MDAiLCJpZCI6IjAifQ" // id=0
        }) {
            assertThatThrownBy(() -> codec.decode(bad))
                    .isInstanceOf(BusinessException.class)
                    .extracting("errorCode").isEqualTo(ErrorCode.INVALID_CURSOR);
        }
    }
}
