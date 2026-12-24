package com.insightlog.domain.home.controller;

import com.insightlog.domain.home.dto.HomeResponse;
import com.insightlog.domain.home.service.HomeQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 홈 화면 조회 엔드포인트({@code GET /api/v1/home})를 제공하는 REST 컨트롤러.
 */
@RestController
@RequestMapping("/api/v1/home")
@RequiredArgsConstructor
public class HomeController {

    private final HomeQueryService homeQueryService;

    @GetMapping
    public HomeResponse getHome() {
        return homeQueryService.getHome();
    }
}
