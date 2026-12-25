package com.insightlog.domain.note.controller;

import com.insightlog.domain.note.dto.ArticleSummaryNoteResponse;
import com.insightlog.domain.note.dto.CreateDirectMemoRequest;
import com.insightlog.domain.note.dto.NoteItem;
import com.insightlog.domain.note.dto.UpdateNoteRequest;
import com.insightlog.domain.note.dto.UpsertArticleSummaryRequest;
import com.insightlog.domain.note.entity.NoteType;
import com.insightlog.domain.note.service.NoteCommandService;
import com.insightlog.domain.note.service.NoteQueryService;
import com.insightlog.global.http.IfMatchVersionParser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 통합 노트({@code /api/v1/notes})와 아티클 요약 노트({@code /api/v1/articles/{articleId}/summary})
 * 엔드포인트 및 {@code ETag}/{@code If-Match} 동시성 헤더를 처리하는 REST 컨트롤러.
 */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class NoteController {

    private final NoteQueryService noteQueryService;
    private final NoteCommandService noteCommandService;
    private final IfMatchVersionParser ifMatchVersionParser;

    @GetMapping("/notes")
    public List<NoteItem> list(
            @RequestParam(required = false) NoteType type,
            @RequestParam(required = false) Long categoryId
    ) {
        return noteQueryService.list(type, categoryId);
    }

    @PostMapping("/notes")
    public ResponseEntity<NoteItem> createDirectMemo(
            @Valid @RequestBody CreateDirectMemoRequest request
    ) {
        NoteItem created = noteCommandService.createDirectMemo(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .header(HttpHeaders.ETAG, ifMatchVersionParser.formatEtag(created.version()))
                .body(created);
    }

    @GetMapping("/notes/{noteId}")
    public ResponseEntity<NoteItem> getById(@PathVariable Long noteId) {
        NoteItem note = noteQueryService.getById(noteId);
        return ResponseEntity.ok()
                .header(HttpHeaders.ETAG, ifMatchVersionParser.formatEtag(note.version()))
                .body(note);
    }

    @PatchMapping("/notes/{noteId}")
    public ResponseEntity<NoteItem> update(
            @PathVariable Long noteId,
            @RequestHeader(value = HttpHeaders.IF_MATCH, required = false) String ifMatch,
            @RequestBody UpdateNoteRequest request
    ) {
        NoteItem updated = noteCommandService.updateNote(noteId, ifMatch, request);
        return ResponseEntity.ok()
                .header(HttpHeaders.ETAG, ifMatchVersionParser.formatEtag(updated.version()))
                .body(updated);
    }

    @DeleteMapping("/notes/{noteId}")
    public ResponseEntity<Void> delete(
            @PathVariable Long noteId,
            @RequestHeader(value = HttpHeaders.IF_MATCH, required = false) String ifMatch
    ) {
        noteCommandService.deleteNote(noteId, ifMatch);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/articles/{articleId}/summary")
    public ArticleSummaryNoteResponse getArticleSummary(@PathVariable Long articleId) {
        return noteQueryService.getArticleSummary(articleId);
    }

    @PutMapping("/articles/{articleId}/summary")
    public ResponseEntity<NoteItem> upsertArticleSummary(
            @PathVariable Long articleId,
            @RequestHeader(value = HttpHeaders.IF_MATCH, required = false) String ifMatch,
            @Valid @RequestBody UpsertArticleSummaryRequest request
    ) {
        NoteItem saved = noteCommandService.upsertArticleSummary(articleId, ifMatch, request);
        return ResponseEntity.ok()
                .header(HttpHeaders.ETAG, ifMatchVersionParser.formatEtag(saved.version()))
                .body(saved);
    }

    @DeleteMapping("/articles/{articleId}/summary")
    public ResponseEntity<Void> deleteArticleSummary(@PathVariable Long articleId) {
        noteCommandService.deleteArticleSummary(articleId);
        return ResponseEntity.noContent().build();
    }
}
