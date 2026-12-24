package com.insightlog.domain.urlimport.policy;

import com.insightlog.domain.urlimport.policy.UrlNormalizer.NormalizedUrl;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * {@link UrlNormalizer}의 URL 정규화, 추적 파라미터 제거, SHA-256 해시 일관성 및 스킴 차단을 검증하는 단위 테스트.
 */
class UrlNormalizerTest {

    private final UrlNormalizer normalizer = new UrlNormalizer();

    @Test
    void stripsTrackingParamsSortsQueryAndProducesIdenticalHash() {
        NormalizedUrl a = normalizer.normalize(
                "https://Example.COM:443/posts/intro/?utm_source=x&b=2&fbclid=abc&a=1#section"
        );
        NormalizedUrl b = normalizer.normalize(
                "https://example.com/posts/intro?a=1&b=2&utm_campaign=y&gclid=zzz"
        );

        assertThat(a.normalizedUrl()).isEqualTo("https://example.com/posts/intro?a=1&b=2");
        assertThat(b.normalizedUrl()).isEqualTo(a.normalizedUrl());
        assertThat(a.urlKeyHash()).hasSize(64).isEqualTo(b.urlKeyHash());
    }

    @Test
    void removesDefaultHttpPortAndNormalizesRootPath() {
        NormalizedUrl result = normalizer.normalize("http://Example.com:80");
        assertThat(result.normalizedUrl()).isEqualTo("http://example.com/");
    }

    @Test
    void rejectsNonHttpSchemesUserInfoAndBlankUrls() {
        for (String bad : new String[]{
                "",
                "   ",
                "javascript:alert(1)",
                "file:///etc/passwd",
                "ftp://example.com/file",
                "https://user:pass@example.com/post",
                "not a valid url"
        }) {
            assertThatThrownBy(() -> normalizer.normalize(bad))
                    .isInstanceOf(BusinessException.class)
                    .extracting("errorCode").isEqualTo(ErrorCode.INVALID_URL);
        }
    }
}
