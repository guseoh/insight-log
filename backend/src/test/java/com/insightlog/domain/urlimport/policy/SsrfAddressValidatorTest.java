package com.insightlog.domain.urlimport.policy;

import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.net.InetAddress;
import java.net.URI;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * {@link SsrfAddressValidator}의 내부·루프백·메타데이터·IPv6 대역 차단 및 공인 IP 허용 규칙을 검증하는 단위 테스트.
 */
class SsrfAddressValidatorTest {

    @ParameterizedTest
    @ValueSource(strings = {
            "127.0.0.1",
            "10.0.0.1",
            "172.16.0.1",
            "192.168.1.10",
            "169.254.169.254",
            "100.64.0.1",
            "0.0.0.0",
            "224.0.0.1",
            "::1",
            "fc00::1",
            "fe80::1",
            "::ffff:127.0.0.1"
    })
    void blocksPrivateLoopbackAndMetadataAddresses(String ip) {
        SsrfAddressValidator validator = new SsrfAddressValidator(
                host -> new InetAddress[]{InetAddress.getByName(ip)}
        );
        assertThatThrownBy(() -> validator.validateForFetch(URI.create("https://example.com/article")))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.URL_NOT_ALLOWED_SSRF);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "http://localhost/admin",
            "http://api.internal/secret",
            "http://printer.local/"
    })
    void blocksInternalHostnamesEvenInSyntaxOnlyCheck(String url) {
        SsrfAddressValidator validator = new SsrfAddressValidator(host -> new InetAddress[0]);
        assertThatThrownBy(() -> validator.validateSyntaxOnly(URI.create(url)))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.URL_NOT_ALLOWED_SSRF);
    }

    @Test
    void allowsPublicIpAddress() {
        SsrfAddressValidator validator = new SsrfAddressValidator(
                host -> new InetAddress[]{InetAddress.getByName("93.184.216.34")}
        );
        assertThatCode(() -> validator.validateForFetch(URI.create("https://example.com/post")))
                .doesNotThrowAnyException();
    }
}
