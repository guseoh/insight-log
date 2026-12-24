package com.insightlog.domain.highlight.port;

import com.insightlog.domain.article.entity.UserArticleState;

import java.time.LocalDateTime;

/**
 * 동일 사용자·아티클 단위의 쓰기 작업을 직렬화하기 위한 락 획득 포트 인터페이스.
 * MVP에서는 MySQL 비관적 행 잠금을 사용하며, 추후 Redis 분산 락과 결합해 확장할 수 있다.
 */
public interface ArticleHighlightLockPort {

    /**
     * 지정 사용자와 아티클 조합의 앵커 행({@link UserArticleState})을 확보하고 배타적 락을 획득한다.
     *
     * @param userId 사용자 ID
     * @param articleId 아티클 ID
     * @param now 현재 시각(KST 기준)
     * @return 락이 획득된 {@link UserArticleState}
     */
    UserArticleState acquireLock(Long userId, Long articleId, LocalDateTime now);
}
