package com.insightlog.domain.article.entity;

import com.insightlog.global.common.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Getter
@Entity
@Table(name = "user_article_states")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserArticleState extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "article_id", nullable = false)
    private Long articleId;

    @Column(name = "category_id")
    private Long categoryId;

    @Column(name = "last_block_id")
    private Long lastBlockId;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "reading_status", length = 20, nullable = false)
    private ReadingStatus readingStatus;

    @Column(name = "last_read_at", nullable = false)
    private LocalDateTime lastReadAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    public static UserArticleState createInitial(Long userId, Long articleId, LocalDateTime now) {
        UserArticleState state = new UserArticleState();
        state.userId = userId;
        state.articleId = articleId;
        state.readingStatus = ReadingStatus.IN_PROGRESS;
        state.lastReadAt = now;
        return state;
    }

    public void updateReadingPosition(Long blockId, LocalDateTime now) {
        this.lastBlockId = blockId;
        this.lastReadAt = now;
    }
}
