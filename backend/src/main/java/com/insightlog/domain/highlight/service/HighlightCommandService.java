package com.insightlog.domain.highlight.service;

import com.insightlog.domain.activity.entity.ActivityTargetType;
import com.insightlog.domain.activity.entity.ActivityType;
import com.insightlog.domain.activity.port.LearningActivityRecorderPort;
import com.insightlog.domain.article.entity.Article;
import com.insightlog.domain.article.entity.ArticleBlock;
import com.insightlog.domain.article.entity.UserArticleState;
import com.insightlog.domain.article.policy.PublishedArticleBlockLookup;
import com.insightlog.domain.article.policy.PublishedArticleBlockLookup.PublishedArticleBlock;
import com.insightlog.domain.article.repository.UserArticleStateRepository;
import com.insightlog.domain.highlight.dto.CreateHighlightRequest;
import com.insightlog.domain.highlight.dto.HighlightResponse;
import com.insightlog.domain.highlight.dto.HighlightResponse.CreateHighlightResult;
import com.insightlog.domain.highlight.dto.UpdateHighlightMemoRequest;
import com.insightlog.domain.highlight.entity.Highlight;
import com.insightlog.domain.highlight.policy.HighlightOffsetValidator;
import com.insightlog.domain.highlight.port.ArticleHighlightLockPort;
import com.insightlog.domain.highlight.repository.HighlightOverlapQueryRepository;
import com.insightlog.domain.highlight.repository.HighlightRepository;
import com.insightlog.domain.library.port.LibraryActivitySyncPort;
import com.insightlog.global.auth.CurrentUserProvider;
import com.insightlog.global.common.KstTimeConverter;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import com.insightlog.global.http.IfMatchVersionParser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * 하이라이트 생성·주석 수정·삭제를 전담하는 CQRS-lite Command 서비스.
 * 전역 락 순서({@code user_article_states} → {@code highlights} → {@code library_entries}),
 * {@code client_key} 멱등성, UTF-16 오프셋 검증, 커버링 겹침 검사, {@code If-Match}/{@code @Version} 낙관적 락을 강제한다.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class HighlightCommandService {

    private final CurrentUserProvider currentUserProvider;
    private final Clock clock;
    private final PublishedArticleBlockLookup publishedArticleBlockLookup;
    private final ArticleHighlightLockPort articleHighlightLockPort;
    private final HighlightRepository highlightRepository;
    private final HighlightOverlapQueryRepository highlightOverlapQueryRepository;
    private final HighlightOffsetValidator highlightOffsetValidator;
    private final LibraryActivitySyncPort libraryActivitySyncPort;
    private final IfMatchVersionParser ifMatchVersionParser;
    private final UserArticleStateRepository userArticleStateRepository;
    private final LearningActivityRecorderPort learningActivityRecorderPort;

    /**
     * 단일 문단 하이라이트(및 선택적 주석)를 생성하거나 동일 {@code clientKey} 요청을 멱등 반환한다.
     *
     * @param articleId 대상 아티클 ID
     * @param request 하이라이트 생성 요청 DTO
     * @return 생성 결과(응답 DTO와 신규 생성 여부)
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CreateHighlightResult create(Long articleId, CreateHighlightRequest request) {
        Long userId = currentUserProvider.getCurrentUserId();
        LocalDateTime now = KstTimeConverter.now(clock);

        PublishedArticleBlock target = publishedArticleBlockLookup.requirePublishedBlock(articleId, request.blockId());
        Article article = target.article();
        ArticleBlock block = target.block();

        articleHighlightLockPort.acquireLock(userId, articleId, now);

        Optional<Highlight> existingOpt = highlightRepository.findByUserIdAndClientKey(userId, request.clientKey());
        if (existingOpt.isPresent()) {
            Highlight existing = existingOpt.get();
            if (!matchesIdempotencyTarget(existing, articleId, request)) {
                throw new BusinessException(ErrorCode.HIGHLIGHT_CLIENT_KEY_CONFLICT);
            }
            return new CreateHighlightResult(HighlightResponse.from(existing), false);
        }

        highlightOffsetValidator.validate(
                block.getContentText(),
                request.startOffset(),
                request.endOffset(),
                request.selectedText()
        );
        String normalizedMemo = highlightOffsetValidator.normalizeMemo(request.inlineMemo());

        boolean overlapping = highlightOverlapQueryRepository.existsOverlapping(
                userId,
                articleId,
                block.getId(),
                request.startOffset(),
                request.endOffset()
        );
        if (overlapping) {
            throw new BusinessException(ErrorCode.HIGHLIGHT_OVERLAP);
        }

        Highlight saved = highlightRepository.saveAndFlush(Highlight.create(
                userId,
                articleId,
                block.getId(),
                request.clientKey(),
                request.startOffset(),
                request.endOffset(),
                request.selectedText(),
                request.colorCode(),
                normalizedMemo
        ));

        libraryActivitySyncPort.ensureSeedEntryAndTouch(userId, articleId, article.getTitle(), now);

        Long categoryId = userArticleStateRepository.findByUserIdAndArticleId(userId, articleId)
                .map(UserArticleState::getCategoryId)
                .orElse(null);
        learningActivityRecorderPort.record(
                userId,
                now.toLocalDate(),
                ActivityType.HIGHLIGHT_CREATED,
                ActivityTargetType.ARTICLE,
                articleId,
                categoryId
        );

        return new CreateHighlightResult(HighlightResponse.from(saved), true);
    }

    /**
     * 필수 {@code If-Match} 버전을 검증한 뒤 하이라이트 주석을 수정하거나 제거한다.
     *
     * @param highlightId 하이라이트 ID
     * @param ifMatchHeader 요청 {@code If-Match} 헤더
     * @param request 주석 수정 요청 DTO
     * @return 갱신된 하이라이트 응답 DTO
     */
    public HighlightResponse updateMemo(
            Long highlightId,
            String ifMatchHeader,
            UpdateHighlightMemoRequest request
    ) {
        long expectedVersion = ifMatchVersionParser.parseRequired(ifMatchHeader);
        Long userId = currentUserProvider.getCurrentUserId();
        LocalDateTime now = KstTimeConverter.now(clock);

        Highlight highlight = highlightRepository.findByIdAndUserId(highlightId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.HIGHLIGHT_NOT_FOUND));

        if (!Objects.equals(highlight.getVersion(), expectedVersion)) {
            throw new BusinessException(
                    ErrorCode.HIGHLIGHT_VERSION_CONFLICT,
                    Map.of("currentVersion", highlight.getVersion())
            );
        }

        if (request.isInlineMemoPresent()) {
            String normalizedMemo = highlightOffsetValidator.normalizeMemo(request.getInlineMemo());
            highlight.updateMemo(normalizedMemo);
        }
        if (request.getColorCode() != null) {
            highlight.updateColor(request.getColorCode());
        }
        Highlight flushed = highlightRepository.saveAndFlush(highlight);

        libraryActivitySyncPort.touchIfExists(userId, flushed.getArticleId(), now);
        return HighlightResponse.from(flushed);
    }

    /**
     * 선택적 {@code If-Match} 버전을 검증한 뒤 하이라이트와 연결된 주석을 전체 삭제한다.
     *
     * @param highlightId 하이라이트 ID
     * @param ifMatchHeader 선택적 {@code If-Match} 헤더
     */
    public void delete(Long highlightId, String ifMatchHeader) {
        Optional<Long> expectedVersionOpt = ifMatchVersionParser.parseOptional(ifMatchHeader);
        Long userId = currentUserProvider.getCurrentUserId();
        LocalDateTime now = KstTimeConverter.now(clock);

        Highlight highlight = highlightRepository.findByIdAndUserId(highlightId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.HIGHLIGHT_NOT_FOUND));

        if (expectedVersionOpt.isPresent() && !Objects.equals(highlight.getVersion(), expectedVersionOpt.get())) {
            throw new BusinessException(
                    ErrorCode.HIGHLIGHT_VERSION_CONFLICT,
                    Map.of("currentVersion", highlight.getVersion())
            );
        }

        Long articleId = highlight.getArticleId();
        highlightRepository.delete(highlight);
        highlightRepository.flush();

        libraryActivitySyncPort.touchIfExists(userId, articleId, now);
    }

    private boolean matchesIdempotencyTarget(
            Highlight existing,
            Long articleId,
            CreateHighlightRequest request
    ) {
        return Objects.equals(existing.getArticleId(), articleId)
                && Objects.equals(existing.getBlockId(), request.blockId())
                && existing.getStartOffset() == request.startOffset()
                && existing.getEndOffset() == request.endOffset()
                && Objects.equals(existing.getSelectedText(), request.selectedText());
    }
}
