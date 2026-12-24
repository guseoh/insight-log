package com.insightlog.domain.library.policy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.insightlog.global.common.KstTimeConverter;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 서재 목록·검색의 Keyset 커서({@code lastActivityAt}, {@code id})를 패딩 없는 Base64URL JSON으로
 * 인코딩·디코딩하는 정책 클래스.
 */
@Component
@RequiredArgsConstructor
public class LibraryCursorCodec {

    private static final Base64.Encoder ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder DECODER = Base64.getUrlDecoder();

    private final ObjectMapper objectMapper;

    /**
     * 커서 페이로드에서 추출한 정렬 키 값 객체.
     */
    public record LibraryCursor(LocalDateTime lastActivityAt, Long id) {
    }

    /**
     * 마지막 항목의 활동 시각(KST 오프셋 포함)과 ID를 Base64URL 커서 문자열로 인코딩한다.
     *
     * @param lastActivityAt 활동 시각(KST 기준)
     * @param id 서재 항목 ID
     * @return 인코딩된 커서 문자열
     */
    public String encode(LocalDateTime lastActivityAt, Long id) {
        try {
            Map<String, String> payload = new LinkedHashMap<>();
            payload.put("lastActivityAt", KstTimeConverter.toOffsetDateTime(lastActivityAt).toString());
            payload.put("id", String.valueOf(id));
            byte[] jsonBytes = objectMapper.writeValueAsBytes(payload);
            return ENCODER.encodeToString(jsonBytes);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to encode library cursor", ex);
        }
    }

    /**
     * 요청 커서 문자열을 디코딩해 {@link LibraryCursor}로 변환한다.
     *
     * @param rawCursor 요청 커서 문자열 (null 또는 공백 허용)
     * @return 디코딩된 커서, 입력이 비어 있으면 {@code null}
     * @throws BusinessException 디코딩·파싱·필드 검증 실패 시 {@code 400 INVALID_CURSOR}
     */
    public LibraryCursor decode(String rawCursor) {
        if (rawCursor == null || rawCursor.isBlank()) {
            return null;
        }
        try {
            byte[] decoded = DECODER.decode(rawCursor.trim());
            JsonNode root = objectMapper.readTree(new String(decoded, StandardCharsets.UTF_8));
            if (root == null || !root.isObject()) {
                throw new BusinessException(ErrorCode.INVALID_CURSOR);
            }
            JsonNode activityNode = root.get("lastActivityAt");
            JsonNode idNode = root.get("id");
            if (activityNode == null || !activityNode.isTextual() || idNode == null) {
                throw new BusinessException(ErrorCode.INVALID_CURSOR);
            }
            OffsetDateTime offsetDateTime = OffsetDateTime.parse(activityNode.asText());
            LocalDateTime kstLocalDateTime = offsetDateTime.atZoneSameInstant(KstTimeConverter.KST).toLocalDateTime();
            long id = Long.parseLong(idNode.asText());
            if (id < 1L) {
                throw new BusinessException(ErrorCode.INVALID_CURSOR);
            }
            return new LibraryCursor(kstLocalDateTime, id);
        } catch (BusinessException ex) {
            throw ex;
        } catch (IllegalArgumentException | DateTimeParseException ex) {
            throw new BusinessException(ErrorCode.INVALID_CURSOR);
        } catch (Exception ex) {
            throw new BusinessException(ErrorCode.INVALID_CURSOR);
        }
    }
}
