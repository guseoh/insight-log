package com.insightlog.domain.home.service;

import com.insightlog.domain.article.entity.Article;
import com.insightlog.domain.article.entity.UserArticleState;
import com.insightlog.domain.article.port.ArticleContentCachePort;
import com.insightlog.domain.article.port.ArticleContentCachePort.FeaturedArticleSnapshot;
import com.insightlog.domain.article.repository.ArticleRepository;
import com.insightlog.domain.article.repository.UserArticleStateRepository;
import com.insightlog.domain.highlight.entity.Highlight;
import com.insightlog.domain.highlight.repository.HighlightRepository;
import com.insightlog.domain.home.dto.HomeResponse;
import com.insightlog.domain.home.dto.HomeResponse.FeaturedArticleResponse;
import com.insightlog.domain.home.dto.HomeResponse.RecentHighlightResponse;
import com.insightlog.domain.home.dto.HomeResponse.ResumeEntryResponse;
import com.insightlog.domain.library.entity.EntryKind;
import com.insightlog.domain.library.entity.LibraryEntry;
import com.insightlog.domain.library.repository.LibraryEntryRepository;
import com.insightlog.global.auth.CurrentUserProvider;
import com.insightlog.global.common.KstTimeConverter;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 홈 화면 조회를 전담하는 CQRS-lite 읽기 전용 서비스.
 * 공유 불변 데이터(대표 칼럼)와 사용자 개인화 데이터(이어 읽기, 최근 표시)를 분리 조회해 N+1을 방지한다.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class HomeQueryService {

    private final CurrentUserProvider currentUserProvider;
    private final ArticleContentCachePort articleContentCachePort;
    private final LibraryEntryRepository libraryEntryRepository;
    private final ArticleRepository articleRepository;
    private final UserArticleStateRepository userArticleStateRepository;
    private final HighlightRepository highlightRepository;

    /**
     * 현재 사용자의 홈 화면 통합 응답을 조회한다.
     *
     * @return 대표 칼럼, 이어 읽기 항목, 최근 표시 목록을 담은 응답 DTO
     */
    public HomeResponse getHome() {
        Long userId = currentUserProvider.getCurrentUserId();

        FeaturedArticleResponse featuredArticle = articleContentCachePort.findLatestFeaturedArticle()
                .map(this::toFeaturedResponse)
                .orElse(null);

        ResumeEntryResponse resumeEntry = loadResumeEntry(userId);
        List<RecentHighlightResponse> recentHighlights = loadRecentHighlights(userId);

        return new HomeResponse(featuredArticle, resumeEntry, recentHighlights);
    }

    private FeaturedArticleResponse toFeaturedResponse(FeaturedArticleSnapshot snapshot) {
        return new FeaturedArticleResponse(
                snapshot.id(),
                snapshot.title(),
                snapshot.subtitle(),
                snapshot.defaultCategoryName(),
                snapshot.estimatedReadMinutes(),
                snapshot.publishDate(),
                snapshot.relatedResourceCount()
        );
    }

    private ResumeEntryResponse loadResumeEntry(Long userId) {
        LibraryEntry entry = libraryEntryRepository
                .findFirstByUserIdAndEntryKindOrderByLastActivityAtDescIdDesc(userId, EntryKind.READER)
                .orElse(null);
        if (entry == null || entry.getArticleId() == null) {
            return null;
        }
        Long articleId = entry.getArticleId();
        String categoryName = articleRepository.findById(articleId)
                .map(Article::getDefaultCategoryName)
                .orElse(null);
        Long lastBlockId = userArticleStateRepository.findByUserIdAndArticleId(userId, articleId)
                .map(UserArticleState::getLastBlockId)
                .orElse(null);
        long highlightCount = highlightRepository.countByUserIdAndArticleId(userId, articleId);

        return new ResumeEntryResponse(
                entry.getId(),
                articleId,
                entry.getTitle(),
                categoryName,
                lastBlockId,
                KstTimeConverter.toOffsetDateTime(entry.getLastActivityAt()),
                highlightCount
        );
    }

    private List<RecentHighlightResponse> loadRecentHighlights(Long userId) {
        List<Highlight> highlights = highlightRepository.findTop5ByUserIdOrderByCreatedAtDescIdDesc(userId);
        if (highlights.isEmpty()) {
            return List.of();
        }
        Set<Long> articleIds = highlights.stream()
                .map(Highlight::getArticleId)
                .collect(Collectors.toSet());
        Map<Long, String> titleByArticleId = articleRepository.findAllByIdIn(articleIds).stream()
                .collect(Collectors.toMap(Article::getId, Article::getTitle));

        return highlights.stream()
                .map(highlight -> new RecentHighlightResponse(
                        highlight.getId(),
                        highlight.getArticleId(),
                        titleByArticleId.getOrDefault(highlight.getArticleId(), ""),
                        highlight.getBlockId(),
                        highlight.getSelectedText(),
                        highlight.getInlineMemo(),
                        KstTimeConverter.toOffsetDateTime(highlight.getCreatedAt())
                ))
                .toList();
    }
}
