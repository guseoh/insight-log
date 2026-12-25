package com.insightlog.domain.category.controller;

import com.insightlog.domain.category.dto.CategoryItem;
import com.insightlog.domain.category.dto.CreateCategoryRequest;
import com.insightlog.domain.category.dto.UpdateCategoryRequest;
import com.insightlog.domain.category.service.CategoryCommandService;
import com.insightlog.domain.category.service.CategoryQueryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 사용자 커스텀 카테고리 CRUD 엔드포인트({@code /api/v1/categories})를 제공하는 컨트롤러.
 */
@RestController
@RequestMapping("/api/v1/categories")
@RequiredArgsConstructor
public class CategoryController {

    private final CategoryQueryService categoryQueryService;
    private final CategoryCommandService categoryCommandService;

    @GetMapping
    public List<CategoryItem> list() {
        return categoryQueryService.list();
    }

    @PostMapping
    public ResponseEntity<CategoryItem> create(@Valid @RequestBody CreateCategoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(categoryCommandService.create(request));
    }

    @PatchMapping("/{categoryId}")
    public CategoryItem update(
            @PathVariable Long categoryId,
            @Valid @RequestBody UpdateCategoryRequest request
    ) {
        return categoryCommandService.update(categoryId, request);
    }

    @DeleteMapping("/{categoryId}")
    public ResponseEntity<Void> delete(@PathVariable Long categoryId) {
        categoryCommandService.delete(categoryId);
        return ResponseEntity.noContent().build();
    }
}
