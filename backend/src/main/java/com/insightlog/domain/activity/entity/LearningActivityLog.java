package com.insightlog.domain.activity.entity;

import com.insightlog.global.common.BaseCreatedEntity;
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
 * 월간 학습 캘린더 집계를 위한 append-only 학습 활동 로그 엔티티.
 * {@code updated_at} 컬럼이 없으므로 {@link BaseCreatedEntity}를 상속한다.
 */
@Getter
@Entity
@Table(name = "learning_activity_logs")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LearningActivityLog extends BaseCreatedEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "activity_date", nullable = false)
    private LocalDate activityDate;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "activity_type", length = 30, nullable = false)
    private ActivityType activityType;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "target_type", length = 20, nullable = false)
    private ActivityTargetType targetType;

    @Column(name = "target_id", nullable = false)
    private Long targetId;

    @Column(name = "category_id")
    private Long categoryId;

    /**
     * 신규 학습 활동 로그 엔티티를 생성한다.
     *
     * @param userId 사용자 ID
     * @param activityDate 활동 일자(KST 기준)
     * @param activityType 활동 유형
     * @param targetType 대상 유형
     * @param targetId 대상 ID
     * @param categoryId 분류 카테고리 ID(미분류 시 null)
     * @return 신규 학습 활동 로그
     */
    public static LearningActivityLog create(
            Long userId,
            LocalDate activityDate,
            ActivityType activityType,
            ActivityTargetType targetType,
            Long targetId,
            Long categoryId
    ) {
        LearningActivityLog log = new LearningActivityLog();
        log.userId = userId;
        log.activityDate = activityDate;
        log.activityType = activityType;
        log.targetType = targetType;
        log.targetId = targetId;
        log.categoryId = categoryId;
        return log;
    }
}
