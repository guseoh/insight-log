package com.insightlog.domain.urlimport.port;

import java.util.function.Supplier;

/**
 * 외부 HTTP 수집의 동시 실행 수를 제한해 WAS 스레드 고갈을 방지하는 Bulkhead 포트 인터페이스.
 */
public interface UrlImportConcurrencyLimiterPort {

    /**
     * 동시 실행 슬롯을 획득한 상태에서 작업을 실행하고 종료 시 반드시 반환한다.
     *
     * @param action 실행할 외부 수집 작업
     * @param <T> 반환 타입
     * @return 작업 결과
     */
    <T> T execute(Supplier<T> action);
}
