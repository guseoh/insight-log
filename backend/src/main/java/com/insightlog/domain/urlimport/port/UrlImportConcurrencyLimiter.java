package com.insightlog.domain.urlimport.port;

/**
 * 외부 HTTP 수집의 동시 실행 수를 제한해 WAS 스레드 고갈을 방지하는 Bulkhead 컴포넌트.
 */
@org.springframework.stereotype.Component
public class UrlImportConcurrencyLimiter {

    private static final int MAX_CONCURRENT_FETCHES = 8;
    private static final long ACQUIRE_TIMEOUT_MILLIS = 2_000L;

    private final java.util.concurrent.Semaphore semaphore =
            new java.util.concurrent.Semaphore(MAX_CONCURRENT_FETCHES, true);

    /**
     * 동시 실행 슬롯을 획득한 상태에서 작업을 수행하고 반드시 슬롯을 반환한다.
     *
     * @param action 외부 수집 작업
     * @param <T> 반환 타입
     * @return 작업 결과
     */
    public <T> T execute(java.util.function.Supplier<T> action) {
        boolean acquired = false;
        try {
            acquired = semaphore.tryAcquire(
                    ACQUIRE_TIMEOUT_MILLIS,
                    java.util.concurrent.TimeUnit.MILLISECONDS
            );
            if (!acquired) {
                throw new com.insightlog.global.error.BusinessException(
                        com.insightlog.global.error.ErrorCode.URL_EXTRACT_FAILED,
                        "현재 외부 문서 수집 요청이 많습니다. 잠시 후 다시 시도해 주세요."
                );
            }
            return action.get();
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new com.insightlog.global.error.BusinessException(
                    com.insightlog.global.error.ErrorCode.URL_EXTRACT_FAILED,
                    "문서 수집이 중단되었습니다. 다시 시도해 주세요."
            );
        } finally {
            if (acquired) {
                semaphore.release();
            }
        }
    }
}
