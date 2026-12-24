package com.insightlog.domain.urlimport.port;

/**
 * URL 가져오기 요청의 사용자별 호출 빈도를 제한하는 확장 포트 인터페이스.
 * MVP에서는 인메모리 구현을 사용하며, 추후 Redis Sliding Window 구현체로 교체 가능하다.
 */
public interface UrlImportRateLimiterPort {

    /**
     * 현재 사용자의 URL 수집 요청 허용 여부를 검사하고 카운트를 증가시킨다.
     *
     * @param userId 사용자 ID
     */
    void checkAndAcquire(Long userId);
}
