package com.insightlog.domain.note.entity;

import com.insightlog.global.common.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import jakarta.persistence.Version;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.springframework.data.domain.Persistable;

import java.time.LocalDate;

/**
 * 아티클 요약({@link NoteType#ARTICLE_SUMMARY})과 독립 직접 메모({@link NoteType#DIRECT_MEMO})를
 * 통합 저장하는 노트 엔티티.
 * DB 제약({@code version >= 1}) 및 API 초기 버전 계약을 유지하기 위해 {@link Persistable}로 신규 여부를 판별한다.
 */
@Getter
@Entity
@Table(name = "notes")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Note extends BaseTimeEntity implements Persistable<Long> {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "article_id")
    private Long articleId;

    @Column(name = "category_id")
    private Long categoryId;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "note_type", length = 20, nullable = false)
    private NoteType noteType;

    @Column(name = "title", length = 200, nullable = false)
    private String title;

    @JdbcTypeCode(SqlTypes.LONGVARCHAR)
    @Column(name = "content_md", columnDefinition = "TEXT", nullable = false)
    private String contentMd;

    @Column(name = "recorded_date", nullable = false)
    private LocalDate recordedDate;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 1L;

    /**
     * 독립 직접 메모({@link NoteType#DIRECT_MEMO}) 엔티티를 생성한다.
     */
    public static Note createDirectMemo(
            Long userId,
            Long categoryId,
            String title,
            String contentMd,
            LocalDate recordedDate
    ) {
        Note note = new Note();
        note.userId = userId;
        note.articleId = null;
        note.categoryId = categoryId;
        note.noteType = NoteType.DIRECT_MEMO;
        note.title = title;
        note.contentMd = contentMd;
        note.recordedDate = recordedDate;
        note.version = 1L;
        return note;
    }

    /**
     * 아티클 요약({@link NoteType#ARTICLE_SUMMARY}) 엔티티를 생성한다.
     */
    public static Note createArticleSummary(
            Long userId,
            Long articleId,
            Long categoryId,
            String title,
            String contentMd,
            LocalDate recordedDate
    ) {
        Note note = new Note();
        note.userId = userId;
        note.articleId = articleId;
        note.categoryId = categoryId;
        note.noteType = NoteType.ARTICLE_SUMMARY;
        note.title = title;
        note.contentMd = contentMd;
        note.recordedDate = recordedDate;
        note.version = 1L;
        return note;
    }

    public void updateTitle(String title) {
        this.title = title;
    }

    public void updateContentMd(String contentMd) {
        this.contentMd = contentMd;
    }

    public void updateCategoryId(Long categoryId) {
        this.categoryId = categoryId;
    }

    public void updateRecordedDate(LocalDate recordedDate) {
        this.recordedDate = recordedDate;
    }

    @Override
    @Transient
    public boolean isNew() {
        return this.id == null;
    }
}
