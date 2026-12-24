package com.insightlog.domain.urlimport.policy;

import com.insightlog.domain.urlimport.port.DnsResolverPort;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.net.Inet4Address;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.Locale;
import java.util.Map;

/**
 * SSRF 공격을 차단하기 위해 URL 스킴·호스트명 및 DNS 해석된 모든 IP 대역을 검증하는 보안 정책 클래스.
 * 루프백, 사설, 링크로컬(클라우드 메타데이터 {@code 169.254.169.254} 포함), CGNAT, 멀티캐스트, 미지정 주소를 거부한다.
 */
@Component
@RequiredArgsConstructor
public class SsrfAddressValidator {

    private final DnsResolverPort dnsResolverPort;

    /**
     * 네트워크 연결 없이 스킴·호스트명·리터럴 IP만 검사한다(예: 링크 전용 저장).
     *
     * @param uri 검사 대상 URI
     */
    public void validateSyntaxOnly(URI uri) {
        String host = validateSchemeAndHost(uri);
        if (isLiteralIp(host)) {
            try {
                assertPublicAddress(InetAddress.getByName(stripIpv6Brackets(host)), host);
            } catch (UnknownHostException ex) {
                throw new BusinessException(ErrorCode.URL_NOT_ALLOWED_SSRF, Map.of("host", host));
            }
        }
    }

    /**
     * 실제 HTTP 연결 전 스킴·호스트명 검사 및 DNS 해석 결과의 모든 IP가 공인 주소인지 검증한다.
     *
     * @param uri 검사 대상 URI
     */
    public void validateForFetch(URI uri) {
        String host = validateSchemeAndHost(uri);
        InetAddress[] addresses;
        try {
            addresses = dnsResolverPort.resolveAll(stripIpv6Brackets(host));
        } catch (UnknownHostException ex) {
            throw new BusinessException(
                    ErrorCode.URL_EXTRACT_FAILED,
                    "호스트 주소를 찾지 못했습니다.",
                    Map.of("host", host)
            );
        }
        if (addresses == null || addresses.length == 0) {
            throw new BusinessException(
                    ErrorCode.URL_EXTRACT_FAILED,
                    "호스트 주소를 해석하지 못했습니다.",
                    Map.of("host", host)
            );
        }
        for (InetAddress address : addresses) {
            assertPublicAddress(address, host);
        }
    }

    private String validateSchemeAndHost(URI uri) {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!"http".equals(scheme) && !"https".equals(scheme)) {
            throw new BusinessException(ErrorCode.INVALID_URL, "http 또는 https URL만 허용됩니다.");
        }
        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_URL);
        }
        String lowerHost = stripIpv6Brackets(host).toLowerCase(Locale.ROOT);
        if ("localhost".equals(lowerHost)
                || lowerHost.endsWith(".localhost")
                || lowerHost.endsWith(".local")
                || lowerHost.endsWith(".internal")) {
            throw new BusinessException(ErrorCode.URL_NOT_ALLOWED_SSRF, Map.of("host", host));
        }
        return host;
    }

    private void assertPublicAddress(InetAddress address, String host) {
        if (isDisallowedAddress(address)) {
            throw new BusinessException(
                    ErrorCode.URL_NOT_ALLOWED_SSRF,
                    "내부 네트워크 또는 허용되지 않은 IP 주소입니다.",
                    Map.of("host", host)
            );
        }
    }

    private boolean isDisallowedAddress(InetAddress address) {
        if (address.isAnyLocalAddress()
                || address.isLoopbackAddress()
                || address.isLinkLocalAddress()
                || address.isSiteLocalAddress()
                || address.isMulticastAddress()) {
            return true;
        }
        byte[] bytes = address.getAddress();
        if (address instanceof Inet4Address) {
            return isDisallowedIpv4(bytes);
        }
        if (address instanceof Inet6Address) {
            // IPv6 ULA: fc00::/7
            int firstByte = bytes[0] & 0xFF;
            if ((firstByte & 0xFE) == 0xFC) {
                return true;
            }
            // IPv4-mapped IPv6: ::ffff:a.b.c.d
            if (isIpv4MappedIpv6(bytes)) {
                byte[] ipv4 = new byte[]{bytes[12], bytes[13], bytes[14], bytes[15]};
                return isDisallowedIpv4(ipv4);
            }
        }
        return false;
    }

    private boolean isDisallowedIpv4(byte[] b) {
        int a = b[0] & 0xFF;
        int c = b[1] & 0xFF;
        // 0.0.0.0/8 (current network)
        if (a == 0) return true;
        // 10.0.0.0/8 (private)
        if (a == 10) return true;
        // 100.64.0.0/10 (CGNAT)
        if (a == 100 && c >= 64 && c <= 127) return true;
        // 127.0.0.0/8 (loopback)
        if (a == 127) return true;
        // 169.254.0.0/16 (link-local & cloud metadata)
        if (a == 169 && c == 254) return true;
        // 172.16.0.0/12 (private)
        if (a == 172 && c >= 16 && c <= 31) return true;
        // 192.168.0.0/16 (private)
        if (a == 192 && c == 168) return true;
        // 224.0.0.0/4 (multicast) & 240.0.0.0/4 (reserved)
        return a >= 224;
    }

    private boolean isIpv4MappedIpv6(byte[] b) {
        if (b.length != 16) return false;
        for (int i = 0; i < 10; i++) {
            if (b[i] != 0) return false;
        }
        return (b[10] & 0xFF) == 0xFF && (b[11] & 0xFF) == 0xFF;
    }

    private boolean isLiteralIp(String host) {
        String raw = stripIpv6Brackets(host);
        return raw.contains(":") || raw.matches("^\\d{1,3}(\\.\\d{1,3}){3}$");
    }

    private String stripIpv6Brackets(String host) {
        if (host.startsWith("[") && host.endsWith("]") && host.length() > 2) {
            return host.substring(1, host.length() - 1);
        }
        return host;
    }
}
