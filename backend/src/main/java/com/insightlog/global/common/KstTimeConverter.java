package com.insightlog.global.common;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;

/**
 * DB에 저장된 {@link LocalDateTime}을 한국 표준시({@code Asia/Seoul}, {@code +09:00})의
 * {@link OffsetDateTime}으로 변환하는 시간 변환 유틸리티 클래스.
 */
public final class KstTimeConverter {

    public static final ZoneId KST = ZoneId.of("Asia/Seoul");

    private KstTimeConverter() {
    }

    /**
     * 주어진 {@link LocalDateTime}에 KST 오프셋({@code +09:00})을 부여해 반환한다.
     *
     * @param localDateTime 변환할 시각 (null 허용)
     * @return KST 오프셋이 포함된 {@link OffsetDateTime}, 입력이 null이면 null
     */
    public static OffsetDateTime toOffsetDateTime(LocalDateTime localDateTime) {
        if (localDateTime == null) {
            return null;
        }
        return localDateTime.atZone(KST).toOffsetDateTime();
    }
}
