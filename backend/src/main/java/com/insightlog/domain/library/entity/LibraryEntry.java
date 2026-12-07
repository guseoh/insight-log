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

    public static LibraryEntry createFromSeed(Long userId, Long articleId, String title, LocalDateTime now) {
        LibraryEntry entry = new LibraryEntry();
        entry.userId = userId;
        entry.articleId = articleId;
        entry.entryKind = EntryKind.READER;
        entry.title = title;
        entry.lastActivityAt = now;
        return entry;
    }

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

    public void touchActivity(LocalDateTime now) {
        this.lastActivityAt = now;
    }
}
