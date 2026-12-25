package com.insightlog.global.common;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;

/**
 * DB에 저장된 {@link LocalDateTime}을 한국 표준시({@code Asia/Seoul}, {@code +09:00})의
 * {@link OffsetDateTime}으로 변환하고, MySQL {@code DATETIME(6)} 정밀도에 맞춘 현재 시각을 제공하는 유틸리티 클래스.
 */
public final class KstTimeConverter {

    public static final ZoneId KST = ZoneId.of("Asia/Seoul");

    private KstTimeConverter() {
    }

    /**
     * 주어진 {@link Clock}의 현재 시각을 MySQL {@code DATETIME(6)} 마이크로초 정밀도로 절삭해 반환한다.
     *
     * @param clock 주입된 KST 기준 시계
     * @return 마이크로초 정밀도의 현재 {@link LocalDateTime}
     */
    public static LocalDateTime now(Clock clock) {
        return LocalDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);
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
