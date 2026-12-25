package com.insightlog.domain.article.entity;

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
 * 사용자와 아티클 조합당 하나씩 유지되는 읽기 상태 및 마지막 읽기 위치 엔티티.
 * 동일 사용자·글에 대한 하이라이트 동시 생성 시 비관적 행 잠금의 앵커로도 사용된다.
 */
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

    /**
     * 초기 진행 중({@link ReadingStatus#IN_PROGRESS}) 상태의 사용자 아티클 상태를 생성한다.
     *
     * @param userId 사용자 ID
     * @param articleId 아티클 ID
     * @param now 현재 시각(KST 기준)
     * @return 초기 상태 엔티티
     */
    public static UserArticleState createInitial(Long userId, Long articleId, LocalDateTime now) {
        UserArticleState state = new UserArticleState();
        state.userId = userId;
        state.articleId = articleId;
        state.readingStatus = ReadingStatus.IN_PROGRESS;
        state.lastReadAt = now;
        return state;
    }

    /**
     * 마지막으로 읽은 문단 위치와 최근 읽기 시각을 갱신한다.
     *
     * @param blockId 마지막으로 읽은 문단 블록 ID
     * @param now 갱신 시각(KST 기준)
     */
    public void updateReadingPosition(Long blockId, LocalDateTime now) {
        this.lastBlockId = blockId;
        this.lastReadAt = now;
    }

    /**
     * 사용자의 커스텀 카테고리를 지정하거나 해제({@code null})한다.
     *
     * @param categoryId 카테고리 ID(해제 시 null)
     */
    public void assignCategory(Long categoryId) {
        this.categoryId = categoryId;
    }

    /**
     * 읽기 상태를 전환하며, {@link ReadingStatus#COMPLETED}로 전이될 때만 완료 시각을 기록한다.
     *
     * @param newStatus 변경할 읽기 상태
     * @param now 전환 시각(KST 기준)
     * @return {@code COMPLETED}로 새로 전이되었으면 {@code true}
     */
    public boolean updateReadingStatus(ReadingStatus newStatus, LocalDateTime now) {
        boolean transitionedToCompleted = this.readingStatus != ReadingStatus.COMPLETED
                && newStatus == ReadingStatus.COMPLETED;
        this.readingStatus = newStatus;
        if (newStatus == ReadingStatus.COMPLETED) {
            if (transitionedToCompleted) {
                this.completedAt = now;
            }
        } else {
            this.completedAt = null;
        }
        return transitionedToCompleted;
    }
}
