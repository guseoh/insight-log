package com.insightlog.domain.calendar.controller;

import com.insightlog.domain.calendar.dto.CalendarResponse;
import com.insightlog.domain.calendar.service.CalendarQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 월간 학습 캘린더 조회 엔드포인트({@code GET /api/v1/calendar})를 제공하는 REST 컨트롤러.
 */
@RestController
@RequestMapping("/api/v1/calendar")
@RequiredArgsConstructor
public class CalendarController {

    private final CalendarQueryService calendarQueryService;

    @GetMapping
    public CalendarResponse getMonthlyCalendar(@RequestParam(required = false) String month) {
        return calendarQueryService.getMonthlyCalendar(month);
    }
}
