package com.insightlog.domain.calendar.dto;

import com.insightlog.domain.activity.entity.ActivityTargetType;
import com.insightlog.domain.activity.entity.ActivityType;
import com.insightlog.global.json.Json;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

/**
 * 월간 학습 캘린더 집계 응답 DTO({@code GET /api/v1/calendar?month=YYYY-MM}).
 */
public record CalendarResponse(
        String month,
        int activeDays,
        int totalActivities,
        List<CalendarDaySummary> days
) {

    /**
     * 특정 일자의 활동 요약 및 상세 목록 DTO.
     */
    public record CalendarDaySummary(
            LocalDate date,
            int totalCount,
            Map<ActivityType, Integer> countsByType,
            List<CalendarActivityItem> activities
    ) {
    }

    /**
     * 개별 학습 활동 로그 항목 DTO.
     */
    public record CalendarActivityItem(
            @Json Long id,
            LocalDate activityDate,
            ActivityType activityType,
            ActivityTargetType targetType,
            @Json Long targetId,
            String targetTitle,
            @Json Long categoryId,
            String categoryName,
            String categoryColorHex,
            OffsetDateTime createdAt
    ) {
    }
}
