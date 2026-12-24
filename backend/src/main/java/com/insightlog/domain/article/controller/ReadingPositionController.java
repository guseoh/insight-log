package com.insightlog.domain.article.controller;

import com.insightlog.domain.article.dto.UpdateReadingPositionRequest;
import com.insightlog.domain.article.dto.UpdateReadingPositionRequest.ReadingPositionResponse;
import com.insightlog.domain.article.service.ReadingPositionCommandService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 읽기 위치 저장 엔드포인트({@code PUT /api/v1/articles/{articleId}/reading-position})를 제공하는 REST 컨트롤러.
 */
@RestController
@RequestMapping("/api/v1/articles")
@RequiredArgsConstructor
public class ReadingPositionController {

    private final ReadingPositionCommandService readingPositionCommandService;

    @PutMapping("/{articleId}/reading-position")
    public ReadingPositionResponse updateReadingPosition(
            @PathVariable Long articleId,
            @Valid @RequestBody UpdateReadingPositionRequest request
    ) {
        return readingPositionCommandService.updateReadingPosition(articleId, request.blockId());
    }
}
