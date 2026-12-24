package com.insightlog.domain.article.repository;

import com.insightlog.domain.article.entity.UserArticleState;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * 사용자별 아티클 읽기 상태 조회와 비관적 행 잠금을 담당하는 리포지토리.
 */
public interface UserArticleStateRepository extends JpaRepository<UserArticleState, Long> {

    /**
     * 사용자와 아티클 조합의 읽기 상태를 조회한다.
     *
     * @param userId 사용자 ID
     * @param articleId 아티클 ID
     * @return 읽기 상태 Optional
     */
    Optional<UserArticleState> findByUserIdAndArticleId(Long userId, Long articleId);

    /**
     * 서재 목록 페이지의 마지막 읽기 위치를 N+1 없이 조립하기 위해 여러 아티클의 읽기 상태를 배치 조회한다.
     *
     * @param userId 사용자 ID
     * @param articleIds 아티클 ID 목록
     * @return 읽기 상태 목록
     */
    List<UserArticleState> findAllByUserIdAndArticleIdIn(Long userId, Collection<Long> articleIds);

    /**
     * 쓰기 직렬화를 위해 {@code user_article_states} 행에 비관적 쓰기 락({@code FOR UPDATE})을 걸어 조회한다.
     *
     * @param userId 사용자 ID
     * @param articleId 아티클 ID
     * @return 락이 획득된 읽기 상태 Optional
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select uas from UserArticleState uas where uas.userId = :userId and uas.articleId = :articleId")
    Optional<UserArticleState> findForUpdate(
            @Param("userId") Long userId,
            @Param("articleId") Long articleId
    );

    /**
     * 동시 최초 진입 시 세션 오염 없이 앵커 행을 확보하기 위해 {@code INSERT IGNORE}로 초기 행을 생성한다.
     *
     * @param userId 사용자 ID
     * @param articleId 아티클 ID
     * @param now 현재 시각(KST 기준)
     * @return 삽입된 행 수(이미 존재하면 0)
     */
    @Modifying
    @Query(
            value = """
                    INSERT IGNORE INTO user_article_states
                        (user_id, article_id, reading_status, last_read_at, created_at, updated_at)
                    VALUES (:userId, :articleId, 'IN_PROGRESS', :now, :now, :now)
                    """,
            nativeQuery = true
    )
    int insertIgnoreInitial(
            @Param("userId") Long userId,
            @Param("articleId") Long articleId,
            @Param("now") LocalDateTime now
    );
}
