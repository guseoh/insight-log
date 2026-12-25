package com.insightlog.domain.category.service;

import com.insightlog.domain.category.dto.CategoryItem;
import com.insightlog.domain.category.repository.CategoryRepository;
import com.insightlog.global.auth.CurrentUserProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * 사용자 커스텀 카테고리 목록 조회를 담당하는 CQRS-lite 읽기 전용 서비스.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CategoryQueryService {

    private final CurrentUserProvider currentUserProvider;
    private final CategoryRepository categoryRepository;

    /**
     * 현재 사용자의 커스텀 카테고리를 정렬 순서대로 조회한다.
     *
     * @return 카테고리 목록
     */
    public List<CategoryItem> list() {
        Long userId = currentUserProvider.getCurrentUserId();
        return categoryRepository.findAllByUserIdOrderBySortOrderAscIdAsc(userId).stream()
                .map(CategoryItem::from)
                .toList();
    }
}
