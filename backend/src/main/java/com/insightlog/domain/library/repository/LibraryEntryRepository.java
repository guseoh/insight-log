package com.insightlog.domain.library.repository;

import com.insightlog.domain.library.entity.EntryKind;
import com.insightlog.domain.library.entity.LibraryEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/**
 * 개인 서재 항목({@link LibraryEntry})의 조회와 영속화를 담당하는 Spring Data JPA 리포지토리.
 */
public interface LibraryEntryRepository extends JpaRepository<LibraryEntry, Long> {

    /**
     * 특정 사용자의 지정 유형 서재 항목 중 가장 최근 활동한 1건을 조회한다.
     *
     * @param userId 사용자 ID
     * @param entryKind 서재 항목 유형
     * @return 최신 서재 항목 Optional
     */
    Optional<LibraryEntry> findFirstByUserIdAndEntryKindOrderByLastActivityAtDescIdDesc(
            Long userId,
            EntryKind entryKind
    );

    /**
     * 사용자와 아티클 조합으로 서재 항목을 조회한다.
     *
     * @param userId 사용자 ID
     * @param articleId 아티클 ID
     * @return 서재 항목 Optional
     */
    Optional<LibraryEntry> findByUserIdAndArticleId(Long userId, Long articleId);
}
