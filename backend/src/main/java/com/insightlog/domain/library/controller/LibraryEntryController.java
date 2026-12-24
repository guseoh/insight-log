package com.insightlog.domain.library.controller;

import com.insightlog.domain.library.dto.CreateLibraryEntryRequest;
import com.insightlog.domain.library.dto.CreateLibraryEntryResponse;
import com.insightlog.domain.library.dto.LibraryEntryKindFilter;
import com.insightlog.domain.library.dto.LibrarySearchResponse;
import com.insightlog.domain.library.service.LibraryCommandService;
import com.insightlog.domain.library.service.LibraryQueryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 개인 서재 항목 등록과 커서 기반 통합 검색 엔드포인트({@code /api/v1/library/entries})를 제공하는 컨트롤러.
 */
@RestController
@RequestMapping("/api/v1/library/entries")
@RequiredArgsConstructor
public class LibraryEntryController {

    private final LibraryCommandService libraryCommandService;
    private final LibraryQueryService libraryQueryService;

    @PostMapping
    public ResponseEntity<CreateLibraryEntryResponse> create(
            @Valid @RequestBody CreateLibraryEntryRequest request
    ) {
        CreateLibraryEntryResponse response = libraryCommandService.create(request);
        HttpStatus status = response.created() ? HttpStatus.CREATED : HttpStatus.OK;
        return ResponseEntity.status(status).body(response);
    }

    @GetMapping
    public LibrarySearchResponse search(
            @RequestParam(defaultValue = "ALL") LibraryEntryKindFilter kind,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String cursor,
            @RequestParam(defaultValue = "20") int size
    ) {
        return libraryQueryService.search(kind, q, cursor, size);
    }
}
