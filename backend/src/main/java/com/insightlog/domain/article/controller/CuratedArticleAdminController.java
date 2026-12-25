package com.insightlog.domain.article.controller;

import com.insightlog.domain.article.dto.CreateCuratedArticleRequest;
import com.insightlog.domain.article.dto.CreateCuratedArticleResponse;
import com.insightlog.domain.article.service.CuratedArticleCommandService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 데일리 큐레이션 아티클 생성·발행을 제공하는 로컬 관리용 REST 컨트롤러.
 * Codex/Dots 자동화 파이프라인이 초안({@code DRAFT}) 또는 당일 발행({@code PUBLISHED}) 글을 등록할 때 사용한다.
 */
@RestController
@RequestMapping("/api/v1/admin/articles")
@RequiredArgsConstructor
public class CuratedArticleAdminController {

    private final CuratedArticleCommandService curatedArticleCommandService;

    @PostMapping
    public ResponseEntity<CreateCuratedArticleResponse> create(
            @Valid @RequestBody CreateCuratedArticleRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(curatedArticleCommandService.create(request));
    }

    @PatchMapping("/{articleId}/publish")
    public CreateCuratedArticleResponse publish(@PathVariable Long articleId) {
        return curatedArticleCommandService.publish(articleId);
    }
}
