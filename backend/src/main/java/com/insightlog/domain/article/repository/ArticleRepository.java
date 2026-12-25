package com.insightlog.domain.article.repository;

import com.insightlog.domain.article.entity.Article;
import com.insightlog.domain.article.entity.ArticleSourceType;
import com.insightlog.domain.article.entity.ArticleStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * 아티클 메타데이터 조회 및 영속화를 담당하는 Spring Data JPA 리포지토리.
 */
public interface ArticleRepository extends JpaRepository<Article, Long> {

    /**
     * 지정 상태·출처 중 가장 최근 발행된 아티클 1건을 조회한다.
     *
     * @param status 아티클 상태
     * @param sourceType 아티클 출처 유형
     * @return 최신 아티클 Optional
     */
    Optional<Article> findFirstByStatusAndSourceTypeOrderByPublishDateDescIdDesc(
            ArticleStatus status,
            ArticleSourceType sourceType
    );

    /**
     * 지정 상태에 해당하는 아티클을 ID로 조회한다.
     *
     * @param id 아티클 ID
     * @param status 아티클 상태
     * @return 아티클 Optional
     */
    Optional<Article> findByIdAndStatus(Long id, ArticleStatus status);

    /**
     * 여러 ID에 해당하는 아티클을 배치 조회한다.
     *
     * @param ids 아티클 ID 목록
     * @return 아티클 리스트
     */
    List<Article> findAllByIdIn(Collection<Long> ids);

    /**
     * 지정 상태·출처의 모든 아티클을 최신 발행순으로 조회한다.
     *
     * @param status 아티클 상태
     * @param sourceType 아티클 출처 유형
     * @return 정렬된 아티클 목록
     */
    List<Article> findAllByStatusAndSourceTypeOrderByPublishDateDescIdDesc(
            ArticleStatus status,
            ArticleSourceType sourceType
    );

    /**
     * 동일 발행일과 분야 조합으로 등록된 아티클 존재 여부를 확인한다.
     */
    boolean existsByPublishDateAndDefaultCategoryName(LocalDate publishDate, String defaultCategoryName);
}
