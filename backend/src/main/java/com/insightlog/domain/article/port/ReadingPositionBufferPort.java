package com.insightlog.domain.article.port;

import java.time.LocalDateTime;

/**
 * 고빈도 읽기 위치 저장 요청을 흡수·영속화하는 버퍼 포트 인터페이스.
 * MVP에서는 조건부 DB 갱신 어댑터를 사용하며, 추후 Redis Hash Write-Back 버퍼로 확장 가능하다.
 */
public interface ReadingPositionBufferPort {

    /**
     * 사용자의 마지막 읽기 문단 위치를 저장한다.
     *
     * @param userId 사용자 ID
     * @param articleId 아티클 ID
     * @param blockId 마지막으로 읽은 문단 블록 ID
     * @param now 현재 시각(KST 기준)
     * @return 저장 결과(반영된 블록 ID와 읽기 시각)
     */
    ReadingPositionResult savePosition(Long userId, Long articleId, Long blockId, LocalDateTime now);

    /**
     * 읽기 위치 저장 결과 값 객체.
     */
    record ReadingPositionResult(
            Long articleId,
            Long lastBlockId,
            LocalDateTime lastReadAt
    ) {
    }
}
