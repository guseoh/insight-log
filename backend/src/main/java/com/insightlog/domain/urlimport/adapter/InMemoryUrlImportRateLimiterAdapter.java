package com.insightlog.domain.urlimport.adapter;

import com.insightlog.domain.urlimport.port.UrlImportRateLimiterPort;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 사용자당 분당 최대 30회의 URL 수집 요청을 허용하는 인메모리 슬라이딩 윈도우 Rate Limiter 어댑터.
 */
@Component
public class InMemoryUrlImportRateLimiterAdapter implements UrlImportRateLimiterPort {

    private static final int MAX_REQUESTS_PER_WINDOW = 30;
    private static final long WINDOW_MILLIS = 60_000L;

    private final Clock clock;
    private final Map<Long, Deque<Long>> requestLogs = new ConcurrentHashMap<>();

    public InMemoryUrlImportRateLimiterAdapter(Clock clock) {
        this.clock = clock;
    }

    @Override
    public void checkAndAcquire(Long userId) {
        long now = clock.millis();
        Deque<Long> timestamps = requestLogs.computeIfAbsent(userId, ignored -> new ArrayDeque<>());
        synchronized (timestamps) {
            long threshold = now - WINDOW_MILLIS;
            while (!timestamps.isEmpty() && timestamps.peekFirst() <= threshold) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= MAX_REQUESTS_PER_WINDOW) {
                throw new BusinessException(
                        ErrorCode.URL_EXTRACT_FAILED,
                        "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
                        Map.of("retryAfterSeconds", 60)
                );
            }
            timestamps.addLast(now);
        }
    }
}
