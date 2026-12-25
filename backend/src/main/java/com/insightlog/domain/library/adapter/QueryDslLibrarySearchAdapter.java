package com.insightlog.domain.library.adapter;

import com.insightlog.domain.article.entity.QArticleBlock;
import com.insightlog.domain.article.entity.QUserArticleState;
import com.insightlog.domain.highlight.entity.QHighlight;
import com.insightlog.domain.library.dto.HighlightMatchItem;
import com.insightlog.domain.library.dto.LibraryEntryKindFilter;
import com.insightlog.domain.library.entity.EntryKind;
import com.insightlog.domain.library.entity.LibraryEntry;
import com.insightlog.domain.library.entity.QLibraryEntry;
import com.insightlog.domain.library.policy.LibraryCursorCodec.LibraryCursor;
import com.insightlog.domain.library.port.LibrarySearchPort;
import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.Tuple;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.jpa.JPAExpressions;
import com.querydsl.jpa.impl.JPAQueryFactory;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * QueryDSL 기반 Keyset 커서 페이징과 2-쿼리({@code EXISTS} 1차 + 배치 2차) 통합 검색을 수행하는
 * {@link LibrarySearchPort} MVP 어댑터.
 */
@Component
@RequiredArgsConstructor
public class QueryDslLibrarySearchAdapter implements LibrarySearchPort {

    private static final char LIKE_ESCAPE_CHAR = '!';

    private final JPAQueryFactory queryFactory;

    @Override
    public List<LibraryEntry> findPage(
            Long userId,
            LibraryEntryKindFilter kind,
            Long categoryId,
            String keyword,
            LibraryCursor cursor,
            int fetchLimit
    ) {
        QLibraryEntry entry = QLibraryEntry.libraryEntry;
        QHighlight highlight = QHighlight.highlight;
        QUserArticleState state = QUserArticleState.userArticleState;

        BooleanBuilder predicate = new BooleanBuilder();
        predicate.and(entry.userId.eq(userId));

        if (kind == LibraryEntryKindFilter.READER) {
            predicate.and(entry.entryKind.eq(EntryKind.READER));
        } else if (kind == LibraryEntryKindFilter.LINK) {
            predicate.and(entry.entryKind.eq(EntryKind.LINK));
        }

        if (categoryId != null) {
            BooleanExpression categoryExists = JPAExpressions
                    .selectOne()
                    .from(state)
                    .where(
                            state.userId.eq(userId),
                            state.articleId.eq(entry.articleId),
                            state.categoryId.eq(categoryId)
                    )
                    .exists();
            predicate.and(categoryExists);
        }

        if (cursor != null) {
            BooleanExpression cursorCondition = entry.lastActivityAt.lt(cursor.lastActivityAt())
                    .or(entry.lastActivityAt.eq(cursor.lastActivityAt()).and(entry.id.lt(cursor.id())));
            predicate.and(cursorCondition);
        }

        if (keyword != null && !keyword.isEmpty()) {
            String pattern = toContainsPattern(keyword);
            BooleanExpression titleMatch = entry.title.like(pattern, LIKE_ESCAPE_CHAR);
            BooleanExpression highlightExists = JPAExpressions
                    .selectOne()
                    .from(highlight)
                    .where(
                            highlight.userId.eq(userId),
                            highlight.articleId.eq(entry.articleId),
                            highlight.selectedText.like(pattern, LIKE_ESCAPE_CHAR)
                                    .or(highlight.inlineMemo.like(pattern, LIKE_ESCAPE_CHAR))
                    )
                    .exists();
            predicate.and(titleMatch.or(highlightExists));
        }

        return queryFactory
                .selectFrom(entry)
                .where(predicate)
                .orderBy(entry.lastActivityAt.desc(), entry.id.desc())
                .limit(fetchLimit)
                .fetch();
    }

    @Override
    public Map<Long, Long> countHighlightsByArticleIds(Long userId, Collection<Long> articleIds) {
        if (articleIds.isEmpty()) {
            return Map.of();
        }
        QHighlight highlight = QHighlight.highlight;
        List<Tuple> rows = queryFactory
                .select(highlight.articleId, highlight.id.count())
                .from(highlight)
                .where(
                        highlight.userId.eq(userId),
                        highlight.articleId.in(articleIds)
                )
                .groupBy(highlight.articleId)
                .fetch();

        Map<Long, Long> counts = new LinkedHashMap<>();
        for (Tuple row : rows) {
            Long articleId = row.get(highlight.articleId);
            Long count = row.get(highlight.id.count());
            if (articleId != null && count != null) {
                counts.put(articleId, count);
            }
        }
        return counts;
    }

    @Override
    public Map<Long, List<HighlightMatchItem>> findMatchedHighlights(
            Long userId,
            Collection<Long> articleIds,
            String keyword
    ) {
        if (articleIds.isEmpty() || keyword == null || keyword.isEmpty()) {
            return Map.of();
        }
        QHighlight highlight = QHighlight.highlight;
        QArticleBlock block = QArticleBlock.articleBlock;
        String pattern = toContainsPattern(keyword);

        List<Tuple> rows = queryFactory
                .select(
                        highlight.articleId,
                        highlight.id,
                        highlight.blockId,
                        block.blockOrder,
                        highlight.startOffset,
                        highlight.endOffset,
                        highlight.selectedText,
                        highlight.inlineMemo
                )
                .from(highlight)
                .join(block).on(highlight.blockId.eq(block.id))
                .where(
                        highlight.userId.eq(userId),
                        highlight.articleId.in(articleIds),
                        highlight.selectedText.like(pattern, LIKE_ESCAPE_CHAR)
                                .or(highlight.inlineMemo.like(pattern, LIKE_ESCAPE_CHAR))
                )
                .orderBy(block.blockOrder.asc(), highlight.startOffset.asc())
                .fetch();

        Map<Long, List<HighlightMatchItem>> grouped = new LinkedHashMap<>();
        for (Tuple row : rows) {
            Long articleId = row.get(highlight.articleId);
            Integer blockOrder = row.get(block.blockOrder);
            Integer startOffset = row.get(highlight.startOffset);
            Integer endOffset = row.get(highlight.endOffset);
            if (articleId == null || blockOrder == null || startOffset == null || endOffset == null) {
                continue;
            }
            grouped.computeIfAbsent(articleId, ignored -> new ArrayList<>())
                    .add(new HighlightMatchItem(
                            row.get(highlight.id),
                            row.get(highlight.blockId),
                            blockOrder,
                            startOffset,
                            endOffset,
                            row.get(highlight.selectedText),
                            row.get(highlight.inlineMemo)
                    ));
        }
        return grouped;
    }

    private String toContainsPattern(String keyword) {
        String escaped = keyword
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_");
        return "%" + escaped + "%";
    }
}
