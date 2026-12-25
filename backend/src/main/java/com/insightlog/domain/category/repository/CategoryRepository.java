package com.insightlog.domain.category.repository;

import com.insightlog.domain.category.entity.Category;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * 사용자 커스텀 카테고리 조회 및 중복 검사를 담당하는 JPA 리포지토리.
 */
public interface CategoryRepository extends JpaRepository<Category, Long> {

    List<Category> findAllByUserIdOrderBySortOrderAscIdAsc(Long userId);

    Optional<Category> findByIdAndUserId(Long id, Long userId);

    boolean existsByUserIdAndName(Long userId, String name);

    boolean existsByUserIdAndNameAndIdNot(Long userId, String name, Long id);

    List<Category> findAllByUserIdAndIdIn(Long userId, Collection<Long> ids);
}
