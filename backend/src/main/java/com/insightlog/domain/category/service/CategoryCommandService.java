package com.insightlog.domain.category.service;

import com.insightlog.domain.category.dto.CategoryItem;
import com.insightlog.domain.category.dto.CreateCategoryRequest;
import com.insightlog.domain.category.dto.UpdateCategoryRequest;
import com.insightlog.domain.category.entity.Category;
import com.insightlog.domain.category.repository.CategoryRepository;
import com.insightlog.global.auth.CurrentUserProvider;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

/**
 * 사용자 커스텀 카테고리 생성·수정·삭제를 담당하는 CQRS-lite Command 서비스.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class CategoryCommandService {

    private static final int MAX_NAME_LENGTH = 50;

    private final CurrentUserProvider currentUserProvider;
    private final CategoryRepository categoryRepository;

    /**
     * 신규 커스텀 카테고리를 생성한다.
     *
     * @param request 생성 요청 DTO
     * @return 생성된 카테고리 DTO
     */
    public CategoryItem create(CreateCategoryRequest request) {
        Long userId = currentUserProvider.getCurrentUserId();
        String name = normalizeName(request.name());
        if (categoryRepository.existsByUserIdAndName(userId, name)) {
            throw new BusinessException(ErrorCode.CATEGORY_NAME_DUPLICATE);
        }
        String colorHex = request.colorHex().toUpperCase(Locale.ROOT);
        int sortOrder = request.sortOrder() == null ? 0 : request.sortOrder();
        Category saved = categoryRepository.saveAndFlush(Category.create(userId, name, colorHex, sortOrder));
        return CategoryItem.from(saved);
    }

    /**
     * 기존 커스텀 카테고리의 이름·색상·정렬 순서를 부분 수정한다.
     *
     * @param categoryId 수정할 카테고리 ID
     * @param request 수정 요청 DTO
     * @return 수정된 카테고리 DTO
     */
    public CategoryItem update(Long categoryId, UpdateCategoryRequest request) {
        Long userId = currentUserProvider.getCurrentUserId();
        Category category = categoryRepository.findByIdAndUserId(categoryId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.CATEGORY_NOT_FOUND));

        if (request.name() != null) {
            String name = normalizeName(request.name());
            if (categoryRepository.existsByUserIdAndNameAndIdNot(userId, name, categoryId)) {
                throw new BusinessException(ErrorCode.CATEGORY_NAME_DUPLICATE);
            }
            category.updateName(name);
        }
        if (request.colorHex() != null) {
            category.updateColorHex(request.colorHex().toUpperCase(Locale.ROOT));
        }
        if (request.sortOrder() != null) {
            category.updateSortOrder(request.sortOrder());
        }

        Category flushed = categoryRepository.saveAndFlush(category);
        return CategoryItem.from(flushed);
    }

    /**
     * 커스텀 카테고리를 삭제한다. 연결된 읽기 상태·노트·활동 로그는 DB {@code ON DELETE SET NULL}로 해제된다.
     *
     * @param categoryId 삭제할 카테고리 ID
     */
    public void delete(Long categoryId) {
        Long userId = currentUserProvider.getCurrentUserId();
        Category category = categoryRepository.findByIdAndUserId(categoryId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.CATEGORY_NOT_FOUND));
        categoryRepository.delete(category);
        categoryRepository.flush();
    }

    private String normalizeName(String rawName) {
        String trimmed = rawName == null ? "" : rawName.trim();
        if (trimmed.isEmpty() || trimmed.length() > MAX_NAME_LENGTH) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "카테고리 이름은 1자 이상 " + MAX_NAME_LENGTH + "자 이하이어야 합니다."
            );
        }
        return trimmed;
    }
}
