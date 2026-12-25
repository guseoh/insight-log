package com.insightlog.domain.note.controller;

import com.insightlog.domain.note.dto.ArticleSummaryNoteResponse;
import com.insightlog.domain.note.dto.CreateDirectMemoRequest;
import com.insightlog.domain.note.dto.NoteItem;
import com.insightlog.domain.note.dto.UpdateNoteRequest;
import com.insightlog.domain.note.dto.UpsertArticleSummaryRequest;
import com.insightlog.domain.note.entity.NoteType;
import com.insightlog.domain.note.service.NoteCommandService;
import com.insightlog.domain.note.service.NoteQueryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 통합 노트({@code /api/v1/notes})와 아티클 요약 노트({@code /api/v1/articles/{articleId}/summary})
 * 엔드포인트를 제공하는 REST 컨트롤러.
 */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class NoteController {

    private final NoteQueryService noteQueryService;
    private final NoteCommandService noteCommandService;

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
        return ResponseEntity.status(HttpStatus.CREATED).body(noteCommandService.createDirectMemo(request));
    }

    @GetMapping("/notes/{noteId}")
    public NoteItem getById(@PathVariable Long noteId) {
        return noteQueryService.getById(noteId);
    }

    @PatchMapping("/notes/{noteId}")
    public NoteItem update(
            @PathVariable Long noteId,
            @RequestBody UpdateNoteRequest request
    ) {
        return noteCommandService.updateNote(noteId, request);
    }

    @DeleteMapping("/notes/{noteId}")
    public ResponseEntity<Void> delete(@PathVariable Long noteId) {
        noteCommandService.deleteNote(noteId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/articles/{articleId}/summary")
    public ArticleSummaryNoteResponse getArticleSummary(@PathVariable Long articleId) {
        return noteQueryService.getArticleSummary(articleId);
    }

    @PutMapping("/articles/{articleId}/summary")
    public NoteItem upsertArticleSummary(
            @PathVariable Long articleId,
            @Valid @RequestBody UpsertArticleSummaryRequest request
    ) {
        return noteCommandService.upsertArticleSummary(articleId, request);
    }

    @DeleteMapping("/articles/{articleId}/summary")
    public ResponseEntity<Void> deleteArticleSummary(@PathVariable Long articleId) {
        noteCommandService.deleteArticleSummary(articleId);
        return ResponseEntity.noContent().build();
    }
}
