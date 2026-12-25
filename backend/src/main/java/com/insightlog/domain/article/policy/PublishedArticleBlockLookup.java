package com.insightlog.domain.article.policy;

import com.insightlog.domain.article.entity.Article;
import com.insightlog.domain.article.entity.ArticleBlock;
import com.insightlog.domain.article.entity.ArticleStatus;
import com.insightlog.domain.article.repository.ArticleBlockRepository;
import com.insightlog.domain.article.repository.ArticleRepository;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 쓰기 경로에서 발행된 아티클 노출 여부와 대상 문단의 소속 일치를 공통으로 검증·조회하는 도메인 컴포넌트.
 */
@Component
@RequiredArgsConstructor
public class PublishedArticleBlockLookup {

    private final ArticleRepository articleRepository;
    private final ArticleBlockRepository articleBlockRepository;

    /**
     * 검증이 완료된 발행 아티클과 소속 문단 블록 쌍.
     */
    public record PublishedArticleBlock(Article article, ArticleBlock block) {
    }

    /**
     * 아티클이 {@link ArticleStatus#PUBLISHED} 상태이고 문단이 해당 아티클에 속하는지 검증해 반환한다.
     *
     * @param articleId 대상 아티클 ID
     * @param blockId 대상 문단 블록 ID
     * @return 검증된 아티클·문단 쌍
     */
    public PublishedArticleBlock requirePublishedBlock(Long articleId, Long blockId) {
        Article article = articleRepository.findByIdAndStatus(articleId, ArticleStatus.PUBLISHED)
                .orElseThrow(() -> new BusinessException(ErrorCode.ARTICLE_NOT_FOUND));

        ArticleBlock block = articleBlockRepository.findById(blockId)
                .orElseThrow(() -> new BusinessException(ErrorCode.BLOCK_NOT_FOUND));

        if (!block.getArticle().getId().equals(articleId)) {
            throw new BusinessException(ErrorCode.BLOCK_ARTICLE_MISMATCH);
        }
        return new PublishedArticleBlock(article, block);
    }
}
