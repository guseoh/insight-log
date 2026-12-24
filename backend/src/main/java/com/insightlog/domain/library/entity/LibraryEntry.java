package com.insightlog.domain.library.entity;

import com.insightlog.global.common.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

/**
 * 사용자의 개인 서재 항목을 통합 관리하는 엔티티.
 * 리더 글({@link EntryKind#READER})과 본문 미추출 링크 카드({@link EntryKind#LINK})를 함께 표현하며,
 * 역정규화된 {@code last_activity_at}으로 커서 기반 최근 활동 정렬을 지원한다.
 */
@Getter
@Entity
@Table(name = "library_entries")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LibraryEntry extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "article_id")
    private Long articleId;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "entry_kind", length = 20, nullable = false)
    private EntryKind entryKind;

    @Column(name = "source_url", length = 2048)
    private String sourceUrl;

    @Column(name = "normalized_url", length = 2048)
    private String normalizedUrl;

    @Column(name = "url_key_hash", length = 64)
    private String urlKeyHash;

    @Column(name = "title", length = 200, nullable = false)
    private String title;

    @Column(name = "source_author", length = 100)
    private String sourceAuthor;

    @Column(name = "source_published_at", length = 50)
    private String sourcePublishedAt;

    @Column(name = "last_activity_at", nullable = false)
    private LocalDateTime lastActivityAt;

    /**
     * 큐레이션 시드 아티클을 사용자의 리더 서재 항목으로 생성한다.
     *
     * @param userId 사용자 ID
     * @param articleId 시드 아티클 ID
     * @param title 표시 제목
     * @param now 활동 시각(KST 기준)
     * @return 신규 리더 서재 항목
     */
    public static LibraryEntry createFromSeed(Long userId, Long articleId, String title, LocalDateTime now) {
        LibraryEntry entry = new LibraryEntry();
        entry.userId = userId;
        entry.articleId = articleId;
        entry.entryKind = EntryKind.READER;
        entry.title = title;
        entry.lastActivityAt = now;
        return entry;
    }

    /**
     * 외부 URL에서 본문을 추출한 아티클을 URL 메타데이터와 함께 리더 서재 항목으로 생성한다.
     *
     * @param userId 사용자 ID
     * @param articleId 생성된 아티클 ID
     * @param sourceUrl 원본 URL
     * @param normalizedUrl 정규화된 URL
     * @param urlKeyHash 중복 검사용 SHA-256 해시
     * @param title 추출된 글 제목
     * @param sourceAuthor 원본 작성자
     * @param sourcePublishedAt 원본 발행일 문자열
     * @param now 활동 시각(KST 기준)
     * @return 신규 리더 서재 항목
     */
    public static LibraryEntry createReaderFromUrl(
            Long userId,
            Long articleId,
            String sourceUrl,
            String normalizedUrl,
            String urlKeyHash,
            String title,
            String sourceAuthor,
            String sourcePublishedAt,
            LocalDateTime now
    ) {
        LibraryEntry entry = new LibraryEntry();
        entry.userId = userId;
        entry.articleId = articleId;
        entry.entryKind = EntryKind.READER;
        entry.sourceUrl = sourceUrl;
        entry.normalizedUrl = normalizedUrl;
        entry.urlKeyHash = urlKeyHash;
        entry.title = title;
        entry.sourceAuthor = sourceAuthor;
        entry.sourcePublishedAt = sourcePublishedAt;
        entry.lastActivityAt = now;
        return entry;
    }

    /**
     * 본문 추출이 완료되지 않은 외부 URL을 링크 카드 서재 항목으로 생성한다.
     *
     * @param userId 사용자 ID
     * @param sourceUrl 원본 URL
     * @param normalizedUrl 정규화된 URL
     * @param urlKeyHash 중복 검사용 SHA-256 해시
     * @param title 카드 제목
     * @param now 활동 시각(KST 기준)
     * @return 신규 링크 서재 항목
     */
    public static LibraryEntry createLink(
            Long userId,
            String sourceUrl,
            String normalizedUrl,
            String urlKeyHash,
            String title,
            LocalDateTime now
    ) {
        LibraryEntry entry = new LibraryEntry();
        entry.userId = userId;
        entry.entryKind = EntryKind.LINK;
        entry.sourceUrl = sourceUrl;
        entry.normalizedUrl = normalizedUrl;
        entry.urlKeyHash = urlKeyHash;
        entry.title = title;
        entry.lastActivityAt = now;
        return entry;
    }

    /**
     * 동일 서재 항목 ID를 유지한 채 링크 카드를 리더 항목으로 승격한다.
     *
     * @param articleId 생성된 아티클 ID
     * @param title 추출된 글 제목
     * @param sourceAuthor 원본 작성자
     * @param sourcePublishedAt 원본 발행일 문자열
     * @param now 활동 시각(KST 기준)
     */
    public void promoteToReader(
            Long articleId,
            String title,
            String sourceAuthor,
            String sourcePublishedAt,
            LocalDateTime now
    ) {
        this.articleId = articleId;
        this.entryKind = EntryKind.READER;
        this.title = title;
        this.sourceAuthor = sourceAuthor;
        this.sourcePublishedAt = sourcePublishedAt;
        this.lastActivityAt = now;
    }

    /**
     * 서재 최근 활동 정렬 시각을 갱신한다.
     *
     * @param now 갱신 시각(KST 기준)
     */
    public void touchActivity(LocalDateTime now) {
        this.lastActivityAt = now;
    }
}
