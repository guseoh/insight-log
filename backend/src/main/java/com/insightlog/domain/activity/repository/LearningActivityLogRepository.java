package com.insightlog.domain.activity.repository;

import com.insightlog.domain.activity.entity.LearningActivityLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

/**
 * 학습 활동 로그 저장 및 기간별 조회를 담당하는 JPA 리포지토리.
 */
public interface LearningActivityLogRepository extends JpaRepository<LearningActivityLog, Long> {

    List<LearningActivityLog> findAllByUserIdAndActivityDateBetweenOrderByActivityDateAscIdAsc(
            Long userId,
            LocalDate startDate,
            LocalDate endDate
    );
}
