package com.insightlog.domain.highlight.repository;

import com.querydsl.jpa.impl.JPAQueryFactory;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import static com.insightlog.domain.highlight.entity.QHighlight.highlight;

/**
 * 커버링 인덱스({@code idx_highlights_user_article_block_offset})를 활용해
 * 문단 내 하이라이트 범위 겹침 여부를 판정하는 QueryDSL 전용 조회 리포지토리.
 */
@Repository
@RequiredArgsConstructor
public class HighlightOverlapQueryRepository {

    private final JPAQueryFactory queryFactory;

    /**
     * 지정 문단에서 새 범위 {@code [startOffset, endOffset)}와 겹치는 기존 하이라이트가 있는지 확인한다.
     *
     * @param userId 사용자 ID
     * @param articleId 아티클 ID
     * @param blockId 본문 블록 ID
     * @param startOffset 신규 시작 오프셋(포함)
     * @param endOffset 신규 종료 오프셋(제외)
     * @return 겹치는 하이라이트가 존재하면 {@code true}
     */
    public boolean existsOverlapping(
            Long userId,
            Long articleId,
            Long blockId,
            int startOffset,
            int endOffset
    ) {
        Integer found = queryFactory
                .selectOne()
                .from(highlight)
                .where(
                        highlight.userId.eq(userId),
                        highlight.articleId.eq(articleId),
                        highlight.blockId.eq(blockId),
                        highlight.startOffset.lt(endOffset),
                        highlight.endOffset.gt(startOffset)
                )
                .fetchFirst();
        return found != null;
    }
}
