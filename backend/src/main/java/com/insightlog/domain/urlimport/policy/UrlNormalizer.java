package com.insightlog.domain.urlimport.policy;

import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.URISyntaxException;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * 외부 URL을 검증·정규화하고 중복 방지용 SHA-256 해시를 계산하는 순수 도메인 정책 클래스.
 * 추적 파라미터({@code utm_*}, {@code fbclid}, {@code gclid} 등) 제거, 기본 포트·프래그먼트 제거,
 * 호스트 소문자화, 끝 슬래시 통일을 수행한다.
 */
@Component
public class UrlNormalizer {

    private static final int MAX_URL_LENGTH = 2048;
    private static final Set<String> TRACKING_PARAMS = Set.of(
            "fbclid", "gclid", "mc_cid", "mc_eid", "ref", "igshid", "yclid"
    );

    /**
     * 원본 URL과 정규화된 URL, SHA-256 해시를 함께 보유하는 값 객체.
     */
    public record NormalizedUrl(
            String originalUrl,
            String normalizedUrl,
            String urlKeyHash
    ) {
    }

    /**
     * 입력 URL 문자열을 검증·정규화하고 SHA-256 64자 hex 해시를 생성한다.
     *
     * @param rawUrl 사용자가 입력한 원본 URL
     * @return 정규화 결과
     * @throws BusinessException 문법 오류, 허용되지 않은 스킴, 길이 초과 시 {@code 400 INVALID_URL}
     */
    public NormalizedUrl normalize(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_URL, "URL을 입력해 주세요.");
        }
        String trimmed = rawUrl.trim();
        if (trimmed.length() > MAX_URL_LENGTH) {
            throw new BusinessException(
                    ErrorCode.INVALID_URL,
                    "URL 길이는 최대 " + MAX_URL_LENGTH + "자까지 허용됩니다."
            );
        }

        URI uri = parseUri(trimmed);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!"http".equals(scheme) && !"https".equals(scheme)) {
            throw new BusinessException(ErrorCode.INVALID_URL, "http 또는 https URL만 지원합니다.");
        }
        if (uri.getRawUserInfo() != null) {
            throw new BusinessException(ErrorCode.INVALID_URL, "인증 정보가 포함된 URL은 허용되지 않습니다.");
        }
        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_URL, "호스트가 올바른 URL이 아닙니다.");
        }
        String normalizedHost = host.toLowerCase(Locale.ROOT);
        int port = normalizePort(scheme, uri.getPort());
        String path = normalizePath(uri.getRawPath());
        String query = normalizeQuery(uri.getRawQuery());

        StringBuilder builder = new StringBuilder();
        builder.append(scheme).append("://").append(normalizedHost);
        if (port != -1) {
            builder.append(':').append(port);
        }
        builder.append(path);
        if (query != null && !query.isEmpty()) {
            builder.append('?').append(query);
        }

        String normalized = builder.toString();
        if (normalized.length() > MAX_URL_LENGTH) {
            throw new BusinessException(ErrorCode.INVALID_URL);
        }

        return new NormalizedUrl(trimmed, normalized, sha256Hex(normalized));
    }

    /**
     * 정규화 URL의 표시용 기본 제목을 생성한다.
     *
     * @param normalizedUrl 정규화된 URL
     * @return 최대 200자 기본 제목
     */
    public String fallbackTitle(String normalizedUrl) {
        try {
            URI uri = URI.create(normalizedUrl);
            String host = uri.getHost() == null ? normalizedUrl : uri.getHost();
            String path = uri.getPath();
            String title = (path == null || path.isEmpty() || "/".equals(path)) ? host : host + path;
            return title.length() > 200 ? title.substring(0, 200) : title;
        } catch (IllegalArgumentException ex) {
            return normalizedUrl.length() > 200 ? normalizedUrl.substring(0, 200) : normalizedUrl;
        }
    }

    private URI parseUri(String value) {
        try {
            return new URI(value);
        } catch (URISyntaxException ex) {
            throw new BusinessException(ErrorCode.INVALID_URL, Map.of("url", value));
        }
    }

    private int normalizePort(String scheme, int port) {
        if (port == -1) {
            return -1;
        }
        if (("http".equals(scheme) && port == 80) || ("https".equals(scheme) && port == 443)) {
            return -1;
        }
        return port;
    }

    private String normalizePath(String rawPath) {
        if (rawPath == null || rawPath.isEmpty()) {
            return "/";
        }
        String path = rawPath;
        while (path.length() > 1 && path.endsWith("/")) {
            path = path.substring(0, path.length() - 1);
        }
        return path;
    }

    private String normalizeQuery(String rawQuery) {
        if (rawQuery == null || rawQuery.isBlank()) {
            return null;
        }
        List<String[]> pairs = new ArrayList<>();
        for (String segment : rawQuery.split("&")) {
            if (segment.isEmpty()) {
                continue;
            }
            int eq = segment.indexOf('=');
            String rawKey = eq >= 0 ? segment.substring(0, eq) : segment;
            String rawValue = eq >= 0 ? segment.substring(eq + 1) : "";
            String decodedKey = urlDecode(rawKey);
            String lowerKey = decodedKey.toLowerCase(Locale.ROOT);
            if (lowerKey.startsWith("utm_") || TRACKING_PARAMS.contains(lowerKey)) {
                continue;
            }
            String decodedValue = urlDecode(rawValue);
            pairs.add(new String[]{decodedKey, decodedValue});
        }
        if (pairs.isEmpty()) {
            return null;
        }
        pairs.sort(Comparator.comparing((String[] p) -> p[0]).thenComparing(p -> p[1]));

        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < pairs.size(); i++) {
            if (i > 0) {
                sb.append('&');
            }
            sb.append(urlEncode(pairs.get(i)[0]));
            sb.append('=');
            sb.append(urlEncode(pairs.get(i)[1]));
        }
        return sb.toString();
    }

    private String urlDecode(String value) {
        try {
            return URLDecoder.decode(value, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException ex) {
            return value;
        }
    }

    private String urlEncode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm not available", ex);
        }
    }
}
