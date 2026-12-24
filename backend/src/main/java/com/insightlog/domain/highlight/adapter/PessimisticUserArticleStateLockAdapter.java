package com.insightlog.domain.highlight.adapter;

import com.insightlog.domain.article.entity.UserArticleState;
import com.insightlog.domain.article.repository.UserArticleStateRepository;
import com.insightlog.domain.highlight.port.ArticleHighlightLockPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * {@code user_article_states} 행에 MySQL {@code SELECT ... FOR UPDATE} 락을 걸어
 * 동일 사용자·아티클 쓰기를 직렬화하는 {@link ArticleHighlightLockPort} 구현체.
 * 미존재 행에 대한 Gap Lock 데드락을 피하기 위해 {@code INSERT IGNORE}로 앵커 행을 먼저 확보한 뒤 행 잠금을 획득한다.
 */
@Component
@RequiredArgsConstructor
public class PessimisticUserArticleStateLockAdapter implements ArticleHighlightLockPort {

    private final UserArticleStateRepository userArticleStateRepository;

    @Override
    public UserArticleState acquireLock(Long userId, Long articleId, LocalDateTime now) {
        if (userArticleStateRepository.findByUserIdAndArticleId(userId, articleId).isEmpty()) {
            userArticleStateRepository.insertIgnoreInitial(userId, articleId, now);
        }
        return userArticleStateRepository.findForUpdate(userId, articleId)
                .orElseThrow(() -> new IllegalStateException(
                        "Failed to acquire user_article_states lock for userId=" + userId + ", articleId=" + articleId
                ));
    }
}
