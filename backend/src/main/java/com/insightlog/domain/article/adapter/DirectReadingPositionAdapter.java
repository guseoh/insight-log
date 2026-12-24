package com.insightlog.domain.article.adapter;

import com.insightlog.domain.article.entity.UserArticleState;
import com.insightlog.domain.article.port.ReadingPositionBufferPort;
import com.insightlog.domain.highlight.port.ArticleHighlightLockPort;
import com.insightlog.domain.library.port.LibraryActivitySyncPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDateTime;

/**
 * 전역 락 순서({@code user_article_states} → {@code library_entries})를 지키며
 * 읽기 위치를 DB에 직접 반영하는 {@link ReadingPositionBufferPort} MVP 구현체.
 * 동일 위치의 짧은 간격 중복 요청은 불필요한 UPDATE를 억제한다.
 */
@Component
@RequiredArgsConstructor
public class DirectReadingPositionAdapter implements ReadingPositionBufferPort {

    private static final Duration SAME_BLOCK_UPDATE_THROTTLE = Duration.ofSeconds(30);

    private final ArticleHighlightLockPort articleHighlightLockPort;
    private final LibraryActivitySyncPort libraryActivitySyncPort;

    @Override
    public ReadingPositionResult savePosition(Long userId, Long articleId, Long blockId, LocalDateTime now) {
        UserArticleState state = articleHighlightLockPort.acquireLock(userId, articleId, now);

        boolean sameBlock = blockId.equals(state.getLastBlockId());
        if (sameBlock && state.getLastReadAt() != null
                && Duration.between(state.getLastReadAt(), now).compareTo(SAME_BLOCK_UPDATE_THROTTLE) < 0) {
            return new ReadingPositionResult(articleId, state.getLastBlockId(), state.getLastReadAt());
        }

        state.updateReadingPosition(blockId, now);
        libraryActivitySyncPort.touchIfExists(userId, articleId, now);
        return new ReadingPositionResult(articleId, state.getLastBlockId(), state.getLastReadAt());
    }
}
