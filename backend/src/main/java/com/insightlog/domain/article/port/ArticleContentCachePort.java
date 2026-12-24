package com.insightlog.domain.article.port;

import com.insightlog.domain.article.entity.ArticleSourceType;
import com.insightlog.domain.article.entity.BlockType;
import com.insightlog.domain.article.entity.RelatedResource;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * 발행된 불변 아티클 본문과 홈 대표 칼럼 스냅샷을 조회하는 캐시 경계 포트 인터페이스.
 * MVP에서는 DB 직조회 어댑터를 사용하며, 추후 Redis Cache-Aside 어댑터로 교체 가능하다.
 */
public interface ArticleContentCachePort {

    /**
     * 발행 상태({@code PUBLISHED})인 아티클의 메타데이터와 불변 본문 블록 스냅샷을 조회한다.
     *
     * @param articleId 아티클 ID
     * @return 불변 본문 스냅샷 Optional
     */
    Optional<ArticleContentSnapshot> findPublishedArticleContent(Long articleId);

    /**
     * 홈 화면에 노출할 최신 발행 큐레이션 아티클 스냅샷을 조회한다.
     *
     * @return 대표 칼럼 스냅샷 Optional
     */
    Optional<FeaturedArticleSnapshot> findLatestFeaturedArticle();

    /**
     * 아티클 메타데이터와 본문 블록을 묶은 불변 스냅샷.
     */
    record ArticleContentSnapshot(
            ArticleSnapshot article,
            List<ArticleBlockSnapshot> blocks
    ) {
    }

    /**
     * JPA 엔티티 직접 직렬화를 피하기 위한 불변 아티클 메타데이터 스냅샷.
     */
    record ArticleSnapshot(
            Long id,
            String title,
            String subtitle,
            String defaultCategoryName,
            ArticleSourceType sourceType,
            LocalDate publishDate,
            int estimatedReadMinutes,
            List<String> keyTakeaways,
            List<String> reflectionPrompts,
            List<RelatedResource> relatedResources
    ) {
    }

    /**
     * 불변 본문 블록 스냅샷.
     */
    record ArticleBlockSnapshot(
            Long id,
            int blockOrder,
            BlockType blockType,
            String contentText
    ) {
    }

    /**
     * 홈 화면 대표 칼럼 카드용 불변 스냅샷.
     */
    record FeaturedArticleSnapshot(
            Long id,
            String title,
            String subtitle,
            String defaultCategoryName,
            int estimatedReadMinutes,
            LocalDate publishDate,
            int relatedResourceCount
    ) {
    }
}
