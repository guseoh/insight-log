package com.insightlog.domain.calendar.service;

import com.insightlog.domain.activity.entity.ActivityTargetType;
import com.insightlog.domain.activity.entity.ActivityType;
import com.insightlog.domain.activity.entity.LearningActivityLog;
import com.insightlog.domain.activity.repository.LearningActivityLogRepository;
import com.insightlog.domain.article.entity.Article;
import com.insightlog.domain.article.repository.ArticleRepository;
import com.insightlog.domain.calendar.dto.CalendarResponse;
import com.insightlog.domain.calendar.dto.CalendarResponse.CalendarActivityItem;
import com.insightlog.domain.calendar.dto.CalendarResponse.CalendarDaySummary;
import com.insightlog.domain.category.entity.Category;
import com.insightlog.domain.category.repository.CategoryRepository;
import com.insightlog.domain.note.entity.Note;
import com.insightlog.domain.note.repository.NoteRepository;
import com.insightlog.global.auth.CurrentUserProvider;
import com.insightlog.global.common.KstTimeConverter;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 월별 학습 활동 로그를 집계하고 대상 제목·카테고리 메타데이터를 배치 조회해 반환하는 읽기 전용 서비스.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CalendarQueryService {

    private static final String DELETED_TARGET_TITLE = "삭제된 항목";

    private final CurrentUserProvider currentUserProvider;
    private final Clock clock;
    private final LearningActivityLogRepository learningActivityLogRepository;
    private final ArticleRepository articleRepository;
    private final NoteRepository noteRepository;
    private final CategoryRepository categoryRepository;

    /**
     * 지정 월(미입력 시 KST 현재 월)의 학습 활동 요약과 일자별 상세 목록을 조회한다.
     *
     * @param rawMonth {@code YYYY-MM} 형식의 월 문자열(선택)
     * @return 월간 캘린더 집계 응답
     */
    public CalendarResponse getMonthlyCalendar(String rawMonth) {
        YearMonth yearMonth = parseMonth(rawMonth);
        Long userId = currentUserProvider.getCurrentUserId();

        LocalDate start = yearMonth.atDay(1);
        LocalDate end = yearMonth.atEndOfMonth();

        List<LearningActivityLog> logs = learningActivityLogRepository
                .findAllByUserIdAndActivityDateBetweenOrderByActivityDateAscIdAsc(userId, start, end);

        if (logs.isEmpty()) {
            return new CalendarResponse(yearMonth.toString(), 0, 0, List.of());
        }

        Set<Long> articleIds = logs.stream()
                .filter(log -> log.getTargetType() == ActivityTargetType.ARTICLE)
                .map(LearningActivityLog::getTargetId)
                .collect(Collectors.toSet());
        Map<Long, String> articleTitles = articleIds.isEmpty()
                ? Map.of()
                : articleRepository.findAllByIdIn(articleIds).stream()
                .collect(Collectors.toMap(Article::getId, Article::getTitle));

        Set<Long> noteIds = logs.stream()
                .filter(log -> log.getTargetType() == ActivityTargetType.DIRECT_MEMO)
                .map(LearningActivityLog::getTargetId)
                .collect(Collectors.toSet());
        Map<Long, String> noteTitles = noteIds.isEmpty()
                ? Map.of()
                : noteRepository.findAllByUserIdAndIdIn(userId, noteIds).stream()
                .collect(Collectors.toMap(Note::getId, Note::getTitle));

        Set<Long> categoryIds = logs.stream()
                .map(LearningActivityLog::getCategoryId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, Category> categories = categoryIds.isEmpty()
                ? Map.of()
                : categoryRepository.findAllByUserIdAndIdIn(userId, categoryIds).stream()
                .collect(Collectors.toMap(Category::getId, category -> category));

        Map<LocalDate, List<CalendarActivityItem>> grouped = new LinkedHashMap<>();
        for (LearningActivityLog log : logs) {
            String targetTitle = log.getTargetType() == ActivityTargetType.ARTICLE
                    ? articleTitles.getOrDefault(log.getTargetId(), DELETED_TARGET_TITLE)
                    : noteTitles.getOrDefault(log.getTargetId(), DELETED_TARGET_TITLE);
            Category category = log.getCategoryId() == null ? null : categories.get(log.getCategoryId());
            CalendarActivityItem item = new CalendarActivityItem(
                    log.getId(),
                    log.getActivityDate(),
                    log.getActivityType(),
                    log.getTargetType(),
                    log.getTargetId(),
                    targetTitle,
                    category == null ? null : category.getId(),
                    category == null ? null : category.getName(),
                    category == null ? null : category.getColorHex(),
                    KstTimeConverter.toOffsetDateTime(log.getCreatedAt())
            );
            grouped.computeIfAbsent(log.getActivityDate(), ignored -> new ArrayList<>()).add(item);
        }

        List<CalendarDaySummary> days = new ArrayList<>();
        for (Map.Entry<LocalDate, List<CalendarActivityItem>> entry : grouped.entrySet()) {
            Map<ActivityType, Integer> countsByType = new EnumMap<>(ActivityType.class);
            for (CalendarActivityItem item : entry.getValue()) {
                countsByType.merge(item.activityType(), 1, Integer::sum);
            }
            days.add(new CalendarDaySummary(
                    entry.getKey(),
                    entry.getValue().size(),
                    countsByType,
                    entry.getValue()
            ));
        }

        return new CalendarResponse(yearMonth.toString(), days.size(), logs.size(), days);
    }

    private YearMonth parseMonth(String rawMonth) {
        if (rawMonth == null || rawMonth.isBlank()) {
            return YearMonth.from(KstTimeConverter.now(clock));
        }
        try {
            return YearMonth.parse(rawMonth.trim());
        } catch (DateTimeParseException ex) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "month는 YYYY-MM 형식이어야 합니다.",
                    Map.of("month", rawMonth)
            );
        }
    }
}
