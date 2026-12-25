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
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;

/**
 * 아티클 요약({@link NoteType#ARTICLE_SUMMARY})과 독립 직접 메모({@link NoteType#DIRECT_MEMO})를
 * 통합 저장하는 노트 엔티티.
 */
@Getter
@Entity
@Table(name = "notes")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Note extends BaseTimeEntity {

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
}
