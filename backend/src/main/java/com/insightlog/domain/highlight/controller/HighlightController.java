package com.insightlog.domain.highlight.controller;

import com.insightlog.domain.highlight.dto.CreateHighlightRequest;
import com.insightlog.domain.highlight.dto.HighlightResponse;
import com.insightlog.domain.highlight.dto.HighlightResponse.CreateHighlightResult;
import com.insightlog.domain.highlight.dto.UpdateHighlightMemoRequest;
import com.insightlog.domain.highlight.service.HighlightCommandService;
import com.insightlog.global.http.IfMatchVersionParser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 하이라이트 생성·주석 수정·삭제 REST 엔드포인트와 {@code ETag}/{@code If-Match} 헤더를 처리하는 컨트롤러.
 */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class HighlightController {

    private final HighlightCommandService highlightCommandService;
    private final IfMatchVersionParser ifMatchVersionParser;

    @PostMapping("/articles/{articleId}/highlights")
    public ResponseEntity<HighlightResponse> create(
            @PathVariable Long articleId,
            @Valid @RequestBody CreateHighlightRequest request
    ) {
        CreateHighlightResult result = highlightCommandService.create(articleId, request);
        HttpStatus status = result.created() ? HttpStatus.CREATED : HttpStatus.OK;
        return ResponseEntity.status(status)
                .header(HttpHeaders.ETAG, ifMatchVersionParser.formatEtag(result.response().version()))
                .body(result.response());
    }

    @PatchMapping("/highlights/{highlightId}")
    public ResponseEntity<HighlightResponse> updateMemo(
            @PathVariable Long highlightId,
            @RequestHeader(value = HttpHeaders.IF_MATCH, required = false) String ifMatch,
            @RequestBody UpdateHighlightMemoRequest request
    ) {
        HighlightResponse response = highlightCommandService.updateMemo(highlightId, ifMatch, request);
        return ResponseEntity.ok()
                .header(HttpHeaders.ETAG, ifMatchVersionParser.formatEtag(response.version()))
                .body(response);
    }

    @DeleteMapping("/highlights/{highlightId}")
    public ResponseEntity<Void> delete(
            @PathVariable Long highlightId,
            @RequestHeader(value = HttpHeaders.IF_MATCH, required = false) String ifMatch
    ) {
        highlightCommandService.delete(highlightId, ifMatch);
        return ResponseEntity.noContent().build();
    }
}
