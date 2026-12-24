package com.insightlog.domain.library.service;

import com.insightlog.domain.article.entity.Article;
import com.insightlog.domain.article.entity.ArticleStatus;
import com.insightlog.domain.article.entity.UserArticleState;
import com.insightlog.domain.article.repository.ArticleRepository;
import com.insightlog.domain.highlight.port.ArticleHighlightLockPort;
import com.insightlog.domain.highlight.repository.HighlightRepository;
import com.insightlog.domain.library.dto.CreateLibraryEntryMode;
import com.insightlog.domain.library.dto.CreateLibraryEntryRequest;
import com.insightlog.domain.library.dto.CreateLibraryEntryResponse;
import com.insightlog.domain.library.dto.LibraryEntryItem;
import com.insightlog.domain.library.entity.LibraryEntry;
import com.insightlog.domain.library.repository.LibraryEntryRepository;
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
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.Optional;

/**
 * 서재 항목 등록을 처리하는 CQRS-lite Command 서비스.
 * Step 3에서는 {@code mode: SEED}의 멱등·동시성 안전 등록을 지원한다.
 */
@Service
@RequiredArgsConstructor
public class LibraryCommandService {

    private final CurrentUserProvider currentUserProvider;
    private final Clock clock;
    private final ArticleRepository articleRepository;
    private final ArticleHighlightLockPort articleHighlightLockPort;
    private final LibraryEntryRepository libraryEntryRepository;
    private final HighlightRepository highlightRepository;

    /**
     * 요청 모드에 따라 서재 항목을 등록하거나 기존 항목을 멱등 반환한다.
     *
     * @param request 서재 항목 등록 요청 DTO
     * @return 신규 생성 여부와 서재 항목 DTO
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CreateLibraryEntryResponse create(CreateLibraryEntryRequest request) {
        if (request.mode() != CreateLibraryEntryMode.SEED) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "현재 단계에서는 mode=SEED 등록만 지원합니다.",
                    Map.of("mode", request.mode().name())
            );
        }
        return connectSeedArticle(request.articleId());
    }

    private CreateLibraryEntryResponse connectSeedArticle(Long articleId) {
        if (articleId == null) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "mode=SEED 요청에는 articleId가 필수입니다.",
                    Map.of("articleId", "required")
            );
        }

        Long userId = currentUserProvider.getCurrentUserId();
        LocalDateTime now = LocalDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);

        Article article = articleRepository.findByIdAndStatus(articleId, ArticleStatus.PUBLISHED)
                .orElseThrow(() -> new BusinessException(ErrorCode.ARTICLE_NOT_FOUND));

        UserArticleState state = articleHighlightLockPort.acquireLock(userId, articleId, now);

        Optional<LibraryEntry> existingOpt = libraryEntryRepository.findByUserIdAndArticleId(userId, articleId);
        boolean created = existingOpt.isEmpty();
        LibraryEntry entry = existingOpt.orElseGet(() -> libraryEntryRepository.saveAndFlush(
                LibraryEntry.createFromSeed(userId, articleId, article.getTitle(), now)
        ));

        long highlightCount = highlightRepository.countByUserIdAndArticleId(userId, articleId);
        LibraryEntryItem item = new LibraryEntryItem(
                entry.getId(),
                entry.getEntryKind(),
                entry.getArticleId(),
                entry.getTitle(),
                article.getDefaultCategoryName(),
                entry.getSourceUrl(),
                entry.getSourceAuthor(),
                entry.getSourcePublishedAt(),
                KstTimeConverter.toOffsetDateTime(entry.getLastActivityAt()),
                highlightCount,
                state.getLastBlockId()
        );

        return new CreateLibraryEntryResponse(created, item);
    }
}
