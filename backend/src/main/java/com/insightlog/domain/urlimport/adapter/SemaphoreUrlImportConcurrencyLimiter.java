package com.insightlog.domain.urlimport.adapter;

import com.insightlog.domain.urlimport.port.UrlImportConcurrencyLimiterPort;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import org.springframework.stereotype.Component;

import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

/**
 * {@link Semaphore} 기반으로 외부 URL 동시 수집 수를 최대 8건으로 제한하는
 * {@link UrlImportConcurrencyLimiterPort} 기본 구현체.
 */
@Component
public class SemaphoreUrlImportConcurrencyLimiter implements UrlImportConcurrencyLimiterPort {

    private static final int MAX_CONCURRENT_FETCHES = 8;
    private static final long ACQUIRE_TIMEOUT_MILLIS = 2_000L;

    private final Semaphore semaphore = new Semaphore(MAX_CONCURRENT_FETCHES, true);

    @Override
    public <T> T execute(Supplier<T> action) {
        boolean acquired = false;
        try {
            acquired = semaphore.tryAcquire(ACQUIRE_TIMEOUT_MILLIS, TimeUnit.MILLISECONDS);
            if (!acquired) {
                throw new BusinessException(
                        ErrorCode.URL_EXTRACT_FAILED,
                        "현재 외부 문서 수집 요청이 많습니다. 잠시 후 다시 시도해 주세요."
                );
            }
            return action.get();
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new BusinessException(
                    ErrorCode.URL_EXTRACT_FAILED,
                    "문서 수집이 중단되었습니다. 다시 시도해 주세요."
            );
        } finally {
            if (acquired) {
                semaphore.release();
            }
        }
    }
}
