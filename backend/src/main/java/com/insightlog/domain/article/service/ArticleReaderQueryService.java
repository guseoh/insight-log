package com.insightlog.domain.article.service;

import com.insightlog.domain.article.dto.ArticleDetailResponse;
import com.insightlog.domain.article.dto.ArticleDetailResponse.ArticleSummary;
import com.insightlog.domain.article.dto.ArticleDetailResponse.BlockItem;
import com.insightlog.domain.article.dto.ArticleDetailResponse.HighlightItem;
import com.insightlog.domain.article.dto.ArticleDetailResponse.LibraryEntrySummary;
import com.insightlog.domain.article.dto.ArticleDetailResponse.ReadingStateSummary;
import com.insightlog.domain.article.dto.PublishedArticleSummary;
import com.insightlog.domain.article.entity.ArticleSourceType;
import com.insightlog.domain.article.entity.ArticleStatus;
import com.insightlog.domain.article.port.ArticleContentCachePort;
import com.insightlog.domain.article.port.ArticleContentCachePort.ArticleBlockSnapshot;
import com.insightlog.domain.article.port.ArticleContentCachePort.ArticleContentSnapshot;
import com.insightlog.domain.article.port.ArticleContentCachePort.ArticleSnapshot;
import com.insightlog.domain.article.repository.ArticleRepository;
import com.insightlog.domain.article.repository.UserArticleStateRepository;
import com.insightlog.domain.highlight.entity.Highlight;
import com.insightlog.domain.highlight.repository.HighlightRepository;
import com.insightlog.domain.library.repository.LibraryEntryRepository;
import com.insightlog.global.auth.CurrentUserProvider;
import com.insightlog.global.common.KstTimeConverter;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * 리더 화면 조회를 전담하는 CQRS-lite 읽기 전용 서비스.
 * DB 쓰기 없이 불변 원문 스냅샷과 사용자 상태를 조합하며,
 * 하이라이트는 메모리의 문단 순서 맵으로 정렬해 DB 조인과 Filesort를 제거한다.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ArticleReaderQueryService {

    private final CurrentUserProvider currentUserProvider;
    private final ArticleContentCachePort articleContentCachePort;
    private final ArticleRepository articleRepository;
    private final LibraryEntryRepository libraryEntryRepository;
    private final UserArticleStateRepository userArticleStateRepository;
    private final HighlightRepository highlightRepository;

    /**
     * 발행 상태인 큐레이션 아티클 전체 목록을 최신 발행순으로 조회한다.
     *
     * @return 발행 큐레이션 아티클 요약 목록
     */
    public List<PublishedArticleSummary> listPublishedCuratedArticles() {
        return articleRepository
                .findAllByStatusAndSourceTypeOrderByPublishDateDescIdDesc(
                        ArticleStatus.PUBLISHED,
                        ArticleSourceType.CURATED
                )
                .stream()
                .map(article -> new PublishedArticleSummary(
                        article.getId(),
                        article.getTitle(),
                        article.getSubtitle(),
                        article.getDefaultCategoryName(),
                        article.getEstimatedReadMinutes(),
                        article.getPublishDate(),
                        article.getRelatedResources().size()
                ))
                .toList();
    }

    /**
     * 발행된 아티클의 원문, 본문 블록, 사용자의 서재·읽기 상태·하이라이트를 조회한다.
     *
     * @param articleId 조회할 아티클 ID
     * @return 리더 화면 통합 응답 DTO
     */
    public ArticleDetailResponse getArticleDetail(Long articleId) {
        Long userId = currentUserProvider.getCurrentUserId();

        ArticleContentSnapshot content = articleContentCachePort.findPublishedArticleContent(articleId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ARTICLE_NOT_FOUND));

        ArticleSummary articleSummary = toArticleSummary(content.article());
        List<BlockItem> blocks = content.blocks().stream()
                .map(block -> new BlockItem(
                        block.id(),
                        block.blockOrder(),
                        block.blockType(),
                        block.contentText()
                ))
                .toList();

        LibraryEntrySummary libraryEntry = libraryEntryRepository.findByUserIdAndArticleId(userId, articleId)
                .map(entry -> new LibraryEntrySummary(
                        entry.getId(),
                        entry.getEntryKind(),
                        entry.getSourceUrl(),
                        entry.getSourceAuthor(),
                        entry.getSourcePublishedAt(),
                        KstTimeConverter.toOffsetDateTime(entry.getLastActivityAt())
                ))
                .orElse(null);

        ReadingStateSummary readingState = userArticleStateRepository.findByUserIdAndArticleId(userId, articleId)
                .map(state -> new ReadingStateSummary(
                        state.getCategoryId(),
                        state.getLastBlockId(),
                        state.getReadingStatus(),
                        KstTimeConverter.toOffsetDateTime(state.getLastReadAt()),
                        state.getCompletedAt() == null ? null : KstTimeConverter.toOffsetDateTime(state.getCompletedAt())
                ))
                .orElse(null);

        Map<Long, Integer> blockOrderById = content.blocks().stream()
                .collect(Collectors.toMap(ArticleBlockSnapshot::id, ArticleBlockSnapshot::blockOrder));

        List<HighlightItem> highlights = highlightRepository.findByUserIdAndArticleId(userId, articleId).stream()
                .sorted(Comparator
                        .comparingInt((Highlight h) -> blockOrderById.getOrDefault(h.getBlockId(), Integer.MAX_VALUE))
                        .thenComparingInt(Highlight::getStartOffset))
                .map(highlight -> new HighlightItem(
                        highlight.getId(),
                        highlight.getBlockId(),
                        highlight.getClientKey(),
                        highlight.getStartOffset(),
                        highlight.getEndOffset(),
                        highlight.getSelectedText(),
                        highlight.getColorCode(),
                        highlight.getInlineMemo(),
                        highlight.getVersion(),
                        KstTimeConverter.toOffsetDateTime(highlight.getCreatedAt()),
                        KstTimeConverter.toOffsetDateTime(highlight.getUpdatedAt())
                ))
                .toList();

        return new ArticleDetailResponse(articleSummary, blocks, libraryEntry, readingState, highlights);
    }

    private ArticleSummary toArticleSummary(ArticleSnapshot snapshot) {
        return new ArticleSummary(
                snapshot.id(),
                snapshot.title(),
                snapshot.subtitle(),
                snapshot.defaultCategoryName(),
                snapshot.sourceType(),
                snapshot.publishDate(),
                snapshot.estimatedReadMinutes(),
                snapshot.keyTakeaways(),
                snapshot.reflectionPrompts(),
                snapshot.relatedResources()
        );
    }
}
