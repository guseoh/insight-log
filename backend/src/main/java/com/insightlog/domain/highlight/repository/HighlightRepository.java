package com.insightlog.domain.highlight.repository;

import com.insightlog.domain.highlight.entity.Highlight;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

/**
 * 하이라이트 엔티티의 조회·집계·저장을 담당하는 Spring Data JPA 리포지토리.
 */
public interface HighlightRepository extends JpaRepository<Highlight, Long> {

    /**
     * 특정 사용자의 지정 아티클 내 모든 하이라이트를 조회한다.
     *
     * @param userId 사용자 ID
     * @param articleId 아티클 ID
     * @return 하이라이트 목록
     */
    List<Highlight> findByUserIdAndArticleId(Long userId, Long articleId);

    /**
     * 홈 화면용으로 최근 생성된 하이라이트 최대 5건을 조회한다.
     *
     * @param userId 사용자 ID
     * @return 최신 하이라이트 목록(최대 5건)
     */
    List<Highlight> findTop5ByUserIdOrderByCreatedAtDescIdDesc(Long userId);

    /**
     * 특정 사용자·아티클에 속한 하이라이트 개수를 반환한다.
     *
     * @param userId 사용자 ID
     * @param articleId 아티클 ID
     * @return 하이라이트 개수
     */
    long countByUserIdAndArticleId(Long userId, Long articleId);

    /**
     * 사용자 소유권을 포함해 하이라이트를 단건 조회한다.
     *
     * @param id 하이라이트 ID
     * @param userId 사용자 ID
     * @return 하이라이트 Optional
     */
    Optional<Highlight> findByIdAndUserId(Long id, Long userId);

    /**
     * 멱등성 보장을 위해 사용자와 {@code client_key} 조합으로 하이라이트를 조회한다.
     *
     * @param userId 사용자 ID
     * @param clientKey 클라이언트 요청 키
     * @return 기존 하이라이트 Optional
     */
    Optional<Highlight> findByUserIdAndClientKey(Long userId, String clientKey);
}
