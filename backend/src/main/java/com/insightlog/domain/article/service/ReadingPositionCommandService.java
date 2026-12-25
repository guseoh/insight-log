package com.insightlog.domain.article.service;

import com.insightlog.domain.article.dto.UpdateReadingPositionRequest.ReadingPositionResponse;
import com.insightlog.domain.article.policy.PublishedArticleBlockLookup;
import com.insightlog.domain.article.port.ReadingPositionBufferPort;
import com.insightlog.domain.article.port.ReadingPositionBufferPort.ReadingPositionResult;
import com.insightlog.global.auth.CurrentUserProvider;
import com.insightlog.global.common.KstTimeConverter;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

/**
 * 사용자의 마지막 읽기 문단 위치 갱신을 처리하는 Command 서비스.
 * 아티클 노출 여부와 문단 소속을 검증한 뒤 {@link ReadingPositionBufferPort}에 저장을 위임한다.
 */
@Service
@RequiredArgsConstructor
public class ReadingPositionCommandService {

    private final CurrentUserProvider currentUserProvider;
    private final Clock clock;
    private final PublishedArticleBlockLookup publishedArticleBlockLookup;
    private final ReadingPositionBufferPort readingPositionBufferPort;

    /**
     * 지정 아티클에서 사용자가 마지막으로 읽은 문단 블록 ID를 저장한다.
     *
     * @param articleId 아티클 ID
     * @param blockId 마지막 읽기 문단 블록 ID
     * @return 저장된 읽기 위치 응답 DTO
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ReadingPositionResponse updateReadingPosition(Long articleId, Long blockId) {
        Long userId = currentUserProvider.getCurrentUserId();
        publishedArticleBlockLookup.requirePublishedBlock(articleId, blockId);

        LocalDateTime now = KstTimeConverter.now(clock);
        ReadingPositionResult result = readingPositionBufferPort.savePosition(userId, articleId, blockId, now);

        return new ReadingPositionResponse(
                result.articleId(),
                result.lastBlockId(),
                KstTimeConverter.toOffsetDateTime(result.lastReadAt())
        );
    }
}
