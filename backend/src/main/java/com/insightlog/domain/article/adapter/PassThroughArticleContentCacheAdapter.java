package com.insightlog.domain.article.adapter;

import com.insightlog.domain.article.entity.Article;
import com.insightlog.domain.article.entity.ArticleBlock;
import com.insightlog.domain.article.entity.ArticleSourceType;
import com.insightlog.domain.article.entity.ArticleStatus;
import com.insightlog.domain.article.port.ArticleContentCachePort;
import com.insightlog.domain.article.repository.ArticleBlockRepository;
import com.insightlog.domain.article.repository.ArticleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

/**
 * 별도 캐시 인프라 없이 MySQL 리포지토리에서 불변 아티클 스냅샷을 직접 조회하는 MVP 어댑터.
 */
@Component
@RequiredArgsConstructor
public class PassThroughArticleContentCacheAdapter implements ArticleContentCachePort {

    private final ArticleRepository articleRepository;
    private final ArticleBlockRepository articleBlockRepository;

    @Override
    public Optional<ArticleContentSnapshot> findPublishedArticleContent(Long articleId) {
        Optional<Article> articleOpt = articleRepository.findByIdAndStatus(articleId, ArticleStatus.PUBLISHED);
        if (articleOpt.isEmpty()) {
            return Optional.empty();
        }
        Article article = articleOpt.get();
        List<ArticleBlock> blocks = articleBlockRepository.findByArticleIdOrderByBlockOrderAsc(articleId);

        ArticleSnapshot articleSnapshot = new ArticleSnapshot(
                article.getId(),
                article.getTitle(),
                article.getSubtitle(),
                article.getDefaultCategoryName(),
                article.getSourceType(),
                article.getPublishDate(),
                article.getEstimatedReadMinutes(),
                article.getKeyTakeaways(),
                article.getReflectionPrompts(),
                article.getRelatedResources()
        );
        List<ArticleBlockSnapshot> blockSnapshots = blocks.stream()
                .map(block -> new ArticleBlockSnapshot(
                        block.getId(),
                        block.getBlockOrder(),
                        block.getBlockType(),
                        block.getContentText()
                ))
                .toList();

        return Optional.of(new ArticleContentSnapshot(articleSnapshot, blockSnapshots));
    }

    @Override
    public Optional<FeaturedArticleSnapshot> findLatestFeaturedArticle() {
        return articleRepository
                .findFirstByStatusAndSourceTypeOrderByPublishDateDescIdDesc(
                        ArticleStatus.PUBLISHED,
                        ArticleSourceType.CURATED
                )
                .map(article -> new FeaturedArticleSnapshot(
                        article.getId(),
                        article.getTitle(),
                        article.getSubtitle(),
                        article.getDefaultCategoryName(),
                        article.getEstimatedReadMinutes(),
                        article.getPublishDate(),
                        article.getRelatedResources().size()
                ));
    }
}
