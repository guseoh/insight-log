package com.insightlog.global.http;

import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.Optional;

/**
 * HTTP {@code If-Match} 헤더 파싱과 {@code ETag} 문자열 포맷팅을 전담하는 유틸리티 컴포넌트.
 * 약한 ETag 접두어({@code W/})와 양끝 큰따옴표를 허용하되 와일드카드({@code *})와 비양수 버전은 거부한다.
 */
@Component
public class IfMatchVersionParser {

    /**
     * 필수 {@code If-Match} 헤더에서 양의 정수 버전을 추출한다.
     *
     * @param header 요청 {@code If-Match} 헤더 값
     * @return 파싱된 버전 번호(1 이상)
     * @throws BusinessException 헤더가 누락되면 {@code 428}, 형식이 잘못되면 {@code 400}
     */
    public long parseRequired(String header) {
        if (header == null || header.isBlank()) {
            throw new BusinessException(ErrorCode.IF_MATCH_REQUIRED);
        }
        return parseVersionValue(header);
    }

    /**
     * 선택 {@code If-Match} 헤더가 존재할 경우 양의 정수 버전을 추출한다.
     *
     * @param header 요청 {@code If-Match} 헤더 값 (null 또는 공백 허용)
     * @return 헤더가 없으면 빈 {@link Optional}, 있으면 파싱된 버전 번호(1 이상)
     * @throws BusinessException 형식이 잘못되면 {@code 400}
     */
    public Optional<Long> parseOptional(String header) {
        if (header == null || header.isBlank()) {
            return Optional.empty();
        }
        return Optional.of(parseVersionValue(header));
    }

    /**
     * 엔티티 버전을 HTTP {@code ETag} 헤더 형식({@code "1"})으로 변환한다.
     *
     * @param version 엔티티 버전 번호
     * @return 따옴표로 감싼 ETag 문자열
     */
    public String formatEtag(Long version) {
        return "\"" + version + "\"";
    }

    private long parseVersionValue(String rawHeader) {
        String normalized = rawHeader.trim();
        if ("*".equals(normalized)) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "If-Match 와일드카드(*)는 허용되지 않습니다.",
                    Map.of("If-Match", rawHeader)
            );
        }
        if (normalized.startsWith("W/")) {
            normalized = normalized.substring(2).trim();
        }
        if (normalized.length() >= 2 && normalized.startsWith("\"") && normalized.endsWith("\"")) {
            normalized = normalized.substring(1, normalized.length() - 1).trim();
        }
        try {
            long version = Long.parseLong(normalized);
            if (version < 1L) {
                throw invalidFormat(rawHeader);
            }
            return version;
        } catch (NumberFormatException ex) {
            throw invalidFormat(rawHeader);
        }
    }

    private BusinessException invalidFormat(String rawHeader) {
        return new BusinessException(
                ErrorCode.VALIDATION_ERROR,
                "If-Match 헤더는 1 이상의 정수 버전이어야 합니다.",
                Map.of("If-Match", rawHeader)
        );
    }
}
