package com.insightlog.domain.library.repository;

import com.insightlog.domain.library.entity.EntryKind;
import com.insightlog.domain.library.entity.LibraryEntry;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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

    /**
     * URL 중복 등록 방지를 위해 사용자와 정규화 URL SHA-256 해시로 서재 항목을 조회한다.
     *
     * @param userId 사용자 ID
     * @param urlKeyHash 정규화 URL의 SHA-256 해시(64자 hex)
     * @return 서재 항목 Optional
     */
    Optional<LibraryEntry> findByUserIdAndUrlKeyHash(Long userId, String urlKeyHash);

    /**
     * 사용자 소유권을 포함해 서재 항목을 단건 조회한다.
     *
     * @param id 서재 항목 ID
     * @param userId 사용자 ID
     * @return 서재 항목 Optional
     */
    Optional<LibraryEntry> findByIdAndUserId(Long id, Long userId);

    /**
     * 링크 카드 승격 시 동시 중복 승격을 방지하기 위해 비관적 쓰기 락으로 서재 항목을 조회한다.
     *
     * @param id 서재 항목 ID
     * @param userId 사용자 ID
     * @return 락이 획득된 서재 항목 Optional
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select le from LibraryEntry le where le.id = :id and le.userId = :userId")
    Optional<LibraryEntry> findByIdAndUserIdForUpdate(
            @Param("id") Long id,
            @Param("userId") Long userId
    );
}
