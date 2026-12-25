package com.insightlog.domain.category.entity;

import com.insightlog.global.common.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * 사용자가 아티클·노트·학습 활동을 분류하기 위해 관리하는 커스텀 교양 카테고리 엔티티.
 */
@Getter
@Entity
@Table(name = "categories")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Category extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "name", length = 50, nullable = false)
    private String name;

    @Column(name = "color_hex", length = 7, nullable = false)
    private String colorHex;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    /**
     * 신규 커스텀 카테고리를 생성한다.
     *
     * @param userId 사용자 ID
     * @param name 정규화된 카테고리 이름(1~50자)
     * @param colorHex 16진수 색상 코드({@code #RRGGBB})
     * @param sortOrder 목록 정렬 순서
     * @return 신규 카테고리 엔티티
     */
    public static Category create(Long userId, String name, String colorHex, int sortOrder) {
        Category category = new Category();
        category.userId = userId;
        category.name = name;
        category.colorHex = colorHex;
        category.sortOrder = sortOrder;
        return category;
    }

    /**
     * 카테고리 이름을 갱신한다.
     *
     * @param name 정규화된 새 이름
     */
    public void updateName(String name) {
        this.name = name;
    }

    /**
     * 카테고리 색상 코드를 갱신한다.
     *
     * @param colorHex 16진수 색상 코드({@code #RRGGBB})
     */
    public void updateColorHex(String colorHex) {
        this.colorHex = colorHex;
    }

    /**
     * 카테고리 정렬 순서를 갱신한다.
     *
     * @param sortOrder 새 정렬 순서
     */
    public void updateSortOrder(int sortOrder) {
        this.sortOrder = sortOrder;
    }
}
