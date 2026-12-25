package com.insightlog.domain.activity.adapter;

import com.insightlog.domain.activity.entity.ActivityTargetType;
import com.insightlog.domain.activity.entity.ActivityType;
import com.insightlog.domain.activity.entity.LearningActivityLog;
import com.insightlog.domain.activity.port.LearningActivityRecorderPort;
import com.insightlog.domain.activity.repository.LearningActivityLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;

/**
 * 동일 트랜잭션 내에서 {@code learning_activity_logs}에 동기 저장하는 MVP 어댑터.
 */
@Component
@RequiredArgsConstructor
public class SyncLearningActivityRecorderAdapter implements LearningActivityRecorderPort {

    private final LearningActivityLogRepository learningActivityLogRepository;

    @Override
    public void record(
            Long userId,
            LocalDate activityDate,
            ActivityType activityType,
            ActivityTargetType targetType,
            Long targetId,
            Long categoryId
    ) {
        learningActivityLogRepository.save(LearningActivityLog.create(
                userId,
                activityDate,
                activityType,
                targetType,
                targetId,
                categoryId
        ));
    }
}
