package com.insightlog.domain.article.repository;

import com.insightlog.domain.article.entity.ArticleBlock;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/**
 * 아티클 불변 본문 블록을 문단 순서대로 조회하는 Spring Data JPA 리포지토리.
 */
public interface ArticleBlockRepository extends JpaRepository<ArticleBlock, Long> {

    /**
     * 특정 아티클의 본문 블록을 {@code block_order ASC} 순서로 조회한다.
     *
     * @param articleId 아티클 ID
     * @return 정렬된 본문 블록 목록
     */
    List<ArticleBlock> findByArticleIdOrderByBlockOrderAsc(Long articleId);
}
