package com.insightlog.domain.library.port;

import com.insightlog.domain.library.dto.HighlightMatchItem;
import com.insightlog.domain.library.dto.LibraryEntryKindFilter;
import com.insightlog.domain.library.entity.LibraryEntry;
import com.insightlog.domain.library.policy.LibraryCursorCodec.LibraryCursor;

import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * 서재 커서 목록 조회와 2-쿼리 통합 검색을 추상화하는 포트 인터페이스.
 * MVP에서는 QueryDSL MySQL 어댑터를 사용하며, 추후 {@code ngram} FULLTEXT 또는 OpenSearch로 교체 가능하다.
 */
public interface LibrarySearchPort {

    /**
     * Keyset 커서와 필터·검색어(`EXISTS` 조건)를 적용해 글당 1카드 기준 {@code fetchLimit}건을 조회한다.
     *
     * @param userId 사용자 ID
     * @param kind 유형 필터
     * @param keyword 정규화된 검색어(null 가능)
     * @param cursor 이전 페이지 마지막 커서(null 가능)
     * @param fetchLimit 조회 상한(통상 {@code size + 1})
     * @return 정렬된 서재 항목 목록
     */
    List<LibraryEntry> findPage(
            Long userId,
            LibraryEntryKindFilter kind,
            Long categoryId,
            String keyword,
            LibraryCursor cursor,
            int fetchLimit
    );

    /**
     * 여러 아티클의 사용자 하이라이트 개수를 단일 {@code GROUP BY} 쿼리로 집계한다.
     *
     * @param userId 사용자 ID
     * @param articleIds 아티클 ID 목록
     * @return {@code articleId -> highlightCount} 맵
     */
    Map<Long, Long> countHighlightsByArticleIds(Long userId, Collection<Long> articleIds);

    /**
     * 검색어에 일치하는 하이라이트를 원문 순서({@code block_order ASC, start_offset ASC})로 1회 배치 조회한다.
     *
     * @param userId 사용자 ID
     * @param articleIds 대상 아티클 ID 목록
     * @param keyword 정규화된 검색어
     * @return {@code articleId -> matches[]} 맵
     */
    Map<Long, List<HighlightMatchItem>> findMatchedHighlights(
            Long userId,
            Collection<Long> articleIds,
            String keyword
    );
}
