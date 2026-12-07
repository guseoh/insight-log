package com.insightlog.global.common;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;

/**
 * LocalDateTime을 한국 시간으로 해석해 +09:00이 포함된 OffsetDateTime으로 바꾼다.
 * 예: 09:00 → 09:00+09:00.
 */
public final class KstTimeConverter {

    public static final ZoneId KST = ZoneId.of("Asia/Seoul");

    private KstTimeConverter() {
    }

    public static OffsetDateTime toOffsetDateTime(LocalDateTime localDateTime) {
        if (localDateTime == null) {
            return null;
        }
        return localDateTime.atZone(KST).toOffsetDateTime();
    }
}

/*
    필요한 이유: API 응답에 UTC 오프셋을 담으면 클라이언트가 정확한 시점을 알 수 있다.
 */