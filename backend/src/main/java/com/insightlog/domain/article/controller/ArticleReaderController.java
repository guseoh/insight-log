package com.insightlog.domain.article.controller;

import com.insightlog.domain.article.dto.ArticleCategoryResponse;
import com.insightlog.domain.article.dto.ArticleDetailResponse;
import com.insightlog.domain.article.dto.ArticleReadingStatusResponse;
import com.insightlog.domain.article.dto.AssignArticleCategoryRequest;
import com.insightlog.domain.article.dto.PublishedArticleSummary;
import com.insightlog.domain.article.dto.UpdateReadingStatusRequest;
import com.insightlog.domain.article.service.ArticleMarkdownExportService;
import com.insightlog.domain.article.service.ArticleReaderQueryService;
import com.insightlog.domain.article.service.ArticleStateCommandService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * 리더 화면 조회, 카테고리·완독 상태 전환, Markdown 내보내기 엔드포인트를 제공하는 REST 컨트롤러.
 */
@RestController
@RequestMapping("/api/v1/articles")
@RequiredArgsConstructor
public class ArticleReaderController {

    private static final MediaType TEXT_MARKDOWN_UTF8 = new MediaType("text", "markdown", StandardCharsets.UTF_8);

    private final ArticleReaderQueryService articleReaderQueryService;
    private final ArticleStateCommandService articleStateCommandService;
    private final ArticleMarkdownExportService articleMarkdownExportService;

    @GetMapping
    public List<PublishedArticleSummary> listPublishedArticles() {
        return articleReaderQueryService.listPublishedCuratedArticles();
    }

    @GetMapping("/{articleId}")
    public ArticleDetailResponse getArticleDetail(@PathVariable Long articleId) {
        return articleReaderQueryService.getArticleDetail(articleId);
    }

    @PutMapping("/{articleId}/category")
    public ArticleCategoryResponse assignCategory(
            @PathVariable Long articleId,
            @RequestBody AssignArticleCategoryRequest request
    ) {
        return articleStateCommandService.assignCategory(articleId, request.categoryId());
    }

    @PutMapping("/{articleId}/reading-status")
    public ArticleReadingStatusResponse updateReadingStatus(
            @PathVariable Long articleId,
            @Valid @RequestBody UpdateReadingStatusRequest request
    ) {
        return articleStateCommandService.updateReadingStatus(articleId, request.readingStatus());
    }

    @GetMapping("/{articleId}/export/markdown")
    public ResponseEntity<byte[]> exportMarkdown(@PathVariable Long articleId) {
        String markdown = articleMarkdownExportService.exportMarkdown(articleId);
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename("article-" + articleId + ".md", StandardCharsets.UTF_8)
                .build();
        return ResponseEntity.ok()
                .contentType(TEXT_MARKDOWN_UTF8)
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .body(markdown.getBytes(StandardCharsets.UTF_8));
    }
}
