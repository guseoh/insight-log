package com.insightlog.domain.article.service;

import com.insightlog.domain.activity.entity.ActivityTargetType;
import com.insightlog.domain.activity.entity.ActivityType;
import com.insightlog.domain.activity.port.LearningActivityRecorderPort;
import com.insightlog.domain.article.dto.ArticleCategoryResponse;
import com.insightlog.domain.article.dto.ArticleReadingStatusResponse;
import com.insightlog.domain.article.entity.Article;
import com.insightlog.domain.article.entity.ReadingStatus;
import com.insightlog.domain.article.entity.UserArticleState;
import com.insightlog.domain.article.repository.ArticleRepository;
import com.insightlog.domain.article.repository.UserArticleStateRepository;
import com.insightlog.domain.category.repository.CategoryRepository;
import com.insightlog.domain.highlight.port.ArticleHighlightLockPort;
import com.insightlog.global.auth.CurrentUserProvider;
import com.insightlog.global.common.KstTimeConverter;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

/**
 * 아티클별 사용자 커스텀 카테고리 지정과 완독 상태 전환을 담당하는 Command 서비스.
 * {@code user_article_states} 행 잠금과 {@code READ_COMMITTED} 격리 수준으로 동시 갱신을 직렬화한다.
 */
@Service
@RequiredArgsConstructor
public class ArticleStateCommandService {

    private final CurrentUserProvider currentUserProvider;
    private final Clock clock;
    private final ArticleRepository articleRepository;
    private final CategoryRepository categoryRepository;
    private final UserArticleStateRepository userArticleStateRepository;
    private final ArticleHighlightLockPort articleHighlightLockPort;
    private final LearningActivityRecorderPort learningActivityRecorderPort;

    /**
     * 발행된 아티클에 사용자의 커스텀 카테고리를 지정하거나 해제({@code null})한다.
     *
     * @param articleId 대상 아티클 ID
     * @param categoryId 지정할 카테고리 ID(해제 시 null)
     * @return 갱신된 아티클 카테고리 응답
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ArticleCategoryResponse assignCategory(Long articleId, Long categoryId) {
        Long userId = currentUserProvider.getCurrentUserId();
        LocalDateTime now = KstTimeConverter.now(clock);

        requirePublishedArticle(articleId);
        if (categoryId != null) {
            categoryRepository.findByIdAndUserId(categoryId, userId)
                    .orElseThrow(() -> new BusinessException(ErrorCode.CATEGORY_NOT_FOUND));
        }

        articleHighlightLockPort.acquireLock(userId, articleId, now);
        UserArticleState state = userArticleStateRepository.findByUserIdAndArticleId(userId, articleId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ARTICLE_NOT_FOUND));

        state.assignCategory(categoryId);
        userArticleStateRepository.saveAndFlush(state);

        return new ArticleCategoryResponse(articleId, state.getCategoryId());
    }

    /**
     * 발행된 아티클의 읽기 상태({@code IN_PROGRESS} ↔ {@code COMPLETED})를 전환한다.
     * {@code COMPLETED}로 새로 전이될 때만 완료 시각과 {@code ARTICLE_COMPLETED} 활동 로그를 기록한다.
     *
     * @param articleId 대상 아티클 ID
     * @param newStatus 목표 읽기 상태
     * @return 갱신된 읽기 상태 응답
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ArticleReadingStatusResponse updateReadingStatus(Long articleId, ReadingStatus newStatus) {
        Long userId = currentUserProvider.getCurrentUserId();
        LocalDateTime now = KstTimeConverter.now(clock);

        requirePublishedArticle(articleId);

        articleHighlightLockPort.acquireLock(userId, articleId, now);
        UserArticleState state = userArticleStateRepository.findByUserIdAndArticleId(userId, articleId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ARTICLE_NOT_FOUND));

        boolean transitionedToCompleted = state.updateReadingStatus(newStatus, now);
        userArticleStateRepository.saveAndFlush(state);

        if (transitionedToCompleted) {
            learningActivityRecorderPort.record(
                    userId,
                    now.toLocalDate(),
                    ActivityType.ARTICLE_COMPLETED,
                    ActivityTargetType.ARTICLE,
                    articleId,
                    state.getCategoryId()
            );
        }

        return new ArticleReadingStatusResponse(
                articleId,
                state.getReadingStatus(),
                state.getCompletedAt() == null ? null : KstTimeConverter.toOffsetDateTime(state.getCompletedAt())
        );
    }

    private Article requirePublishedArticle(Long articleId) {
        Article article = articleRepository.findById(articleId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ARTICLE_NOT_FOUND));
        if (!article.isPublished()) {
            throw new BusinessException(ErrorCode.ARTICLE_NOT_FOUND);
        }
        return article;
    }
}
