package com.insightlog.domain.library.service;

import com.insightlog.domain.article.entity.Article;
import com.insightlog.domain.article.entity.UserArticleState;
import com.insightlog.domain.article.repository.ArticleRepository;
import com.insightlog.domain.article.repository.UserArticleStateRepository;
import com.insightlog.domain.category.entity.Category;
import com.insightlog.domain.category.repository.CategoryRepository;
import com.insightlog.domain.library.dto.HighlightMatchItem;
import com.insightlog.domain.library.dto.LibraryEntryKindFilter;
import com.insightlog.domain.library.dto.LibrarySearchItem;
import com.insightlog.domain.library.dto.LibrarySearchResponse;
import com.insightlog.domain.library.entity.LibraryEntry;
import com.insightlog.domain.library.policy.LibraryCursorCodec;
import com.insightlog.domain.library.policy.LibraryCursorCodec.LibraryCursor;
import com.insightlog.domain.library.port.LibrarySearchPort;
import com.insightlog.global.auth.CurrentUserProvider;
import com.insightlog.global.common.KstTimeConverter;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 서재 커서 목록 조회와 2-쿼리 통합 검색을 전담하는 CQRS-lite 읽기 전용 서비스.
 * 모든 부가 정보(카테고리, 읽기 위치, 표시 수, 일치 발췌)를 배치 조회로 조립해 N+1을 제거한다.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class LibraryQueryService {

    private static final int MIN_PAGE_SIZE = 1;
    private static final int MAX_PAGE_SIZE = 50;

    private final CurrentUserProvider currentUserProvider;
    private final LibraryCursorCodec libraryCursorCodec;
    private final LibrarySearchPort librarySearchPort;
    private final ArticleRepository articleRepository;
    private final UserArticleStateRepository userArticleStateRepository;
    private final CategoryRepository categoryRepository;

    /**
     * 필터·카테고리·검색어·커서를 기반으로 서재 카드 목록 페이지를 조회한다.
     *
     * @param kind 유형 필터({@code ALL}, {@code READER}, {@code LINK})
     * @param categoryId 선택 커스텀 카테고리 ID
     * @param rawQuery 선택 검색어
     * @param rawCursor 선택 커서 문자열
     * @param size 페이지 크기(1~50)
     * @return 글당 1카드 검색 결과 및 다음 커서
     */
    public LibrarySearchResponse search(
            LibraryEntryKindFilter kind,
            Long categoryId,
            String rawQuery,
            String rawCursor,
            int size
    ) {
        if (size < MIN_PAGE_SIZE || size > MAX_PAGE_SIZE) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "size는 " + MIN_PAGE_SIZE + " 이상 " + MAX_PAGE_SIZE + " 이하이어야 합니다.",
                    Map.of("size", size)
            );
        }

        Long userId = currentUserProvider.getCurrentUserId();
        LibraryEntryKindFilter effectiveKind = kind == null ? LibraryEntryKindFilter.ALL : kind;
        String keyword = normalizeKeyword(rawQuery);
        LibraryCursor cursor = libraryCursorCodec.decode(rawCursor);

        List<LibraryEntry> fetched = librarySearchPort.findPage(
                userId,
                effectiveKind,
                categoryId,
                keyword,
                cursor,
                size + 1
        );

        boolean hasNext = fetched.size() > size;
        List<LibraryEntry> pageEntries = hasNext ? fetched.subList(0, size) : fetched;
        if (pageEntries.isEmpty()) {
            return new LibrarySearchResponse(List.of(), null, false);
        }

        Set<Long> articleIds = pageEntries.stream()
                .map(LibraryEntry::getArticleId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Long, String> categoryByArticleId = articleIds.isEmpty()
                ? Map.of()
                : articleRepository.findAllByIdIn(articleIds).stream()
                .collect(Collectors.toMap(Article::getId, Article::getDefaultCategoryName));

        List<UserArticleState> states = articleIds.isEmpty()
                ? List.of()
                : userArticleStateRepository.findAllByUserIdAndArticleIdIn(userId, articleIds);

        Map<Long, Long> lastBlockByArticleId = states.stream()
                .filter(state -> state.getLastBlockId() != null)
                .collect(Collectors.toMap(UserArticleState::getArticleId, UserArticleState::getLastBlockId));

        Map<Long, Long> categoryIdByArticleId = states.stream()
                .filter(state -> state.getCategoryId() != null)
                .collect(Collectors.toMap(UserArticleState::getArticleId, UserArticleState::getCategoryId));

        Set<Long> categoryIds = Set.copyOf(categoryIdByArticleId.values());
        Map<Long, Category> categoryById = categoryIds.isEmpty()
                ? Map.of()
                : categoryRepository.findAllByUserIdAndIdIn(userId, categoryIds).stream()
                .collect(Collectors.toMap(Category::getId, category -> category));

        Map<Long, Long> highlightCountByArticleId = librarySearchPort.countHighlightsByArticleIds(userId, articleIds);

        Map<Long, List<HighlightMatchItem>> matchesByArticleId = keyword == null
                ? Map.of()
                : librarySearchPort.findMatchedHighlights(userId, articleIds, keyword);

        String lowerKeyword = keyword == null ? null : keyword.toLowerCase(Locale.ROOT);
        List<LibrarySearchItem> items = pageEntries.stream()
                .map(entry -> {
                    Long articleId = entry.getArticleId();
                    Long assignedCategoryId = articleId == null ? null : categoryIdByArticleId.get(articleId);
                    Category assignedCategory = assignedCategoryId == null ? null : categoryById.get(assignedCategoryId);
                    boolean matchedInTitle = lowerKeyword != null
                            && entry.getTitle().toLowerCase(Locale.ROOT).contains(lowerKeyword);
                    List<HighlightMatchItem> matches = articleId == null
                            ? List.of()
                            : matchesByArticleId.getOrDefault(articleId, List.of());

                    return new LibrarySearchItem(
                            entry.getId(),
                            entry.getEntryKind(),
                            articleId,
                            entry.getTitle(),
                            articleId == null ? null : categoryByArticleId.get(articleId),
                            assignedCategory == null ? null : assignedCategory.getId(),
                            assignedCategory == null ? null : assignedCategory.getName(),
                            assignedCategory == null ? null : assignedCategory.getColorHex(),
                            entry.getSourceUrl(),
                            entry.getSourceAuthor(),
                            entry.getSourcePublishedAt(),
                            KstTimeConverter.toOffsetDateTime(entry.getLastActivityAt()),
                            articleId == null ? 0L : highlightCountByArticleId.getOrDefault(articleId, 0L),
                            articleId == null ? null : lastBlockByArticleId.get(articleId),
                            matchedInTitle,
                            matches
                    );
                })
                .toList();

        LibraryEntry lastEntry = pageEntries.get(pageEntries.size() - 1);
        String nextCursor = hasNext
                ? libraryCursorCodec.encode(lastEntry.getLastActivityAt(), lastEntry.getId())
                : null;

        return new LibrarySearchResponse(items, nextCursor, hasNext);
    }

    private String normalizeKeyword(String rawQuery) {
        if (rawQuery == null) {
            return null;
        }
        String trimmed = rawQuery.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
