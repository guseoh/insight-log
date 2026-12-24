package com.insightlog.domain.article.controller;

import com.insightlog.domain.article.dto.ArticleDetailResponse;
import com.insightlog.domain.article.service.ArticleReaderQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 리더 화면 조회 엔드포인트({@code GET /api/v1/articles/{articleId}})를 제공하는 REST 컨트롤러.
 */
@RestController
@RequestMapping("/api/v1/articles")
@RequiredArgsConstructor
public class ArticleReaderController {

    private final ArticleReaderQueryService articleReaderQueryService;

    @GetMapping("/{articleId}")
    public ArticleDetailResponse getArticleDetail(@PathVariable Long articleId) {
        return articleReaderQueryService.getArticleDetail(articleId);
    }
}
