package com.insightlog.domain.activity.port;

import com.insightlog.domain.activity.entity.ActivityTargetType;
import com.insightlog.domain.activity.entity.ActivityType;

import java.time.LocalDate;

/**
 * 학습 활동 이벤트 기록 경계를 추상화하는 포트 인터페이스.
 * MVP에서는 동기 DB INSERT 어댑터를 사용하며, 추후 Transactional Outbox/Kafka 어댑터로 교체 가능하다.
 */
public interface LearningActivityRecorderPort {

    /**
     * 사용자의 학습 활동 이벤트를 기록한다.
     *
     * @param userId 사용자 ID
     * @param activityDate 활동 일자(KST 기준)
     * @param activityType 활동 유형
     * @param targetType 대상 리소스 유형
     * @param targetId 대상 리소스 ID
     * @param categoryId 분류 카테고리 ID(미분류 시 null)
     */
    void record(
            Long userId,
            LocalDate activityDate,
            ActivityType activityType,
            ActivityTargetType targetType,
            Long targetId,
            Long categoryId
    );
}
