package com.insightlog.domain.article.entity;

import com.insightlog.global.common.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * 큐레이션 시드 글과 사용자가 URL로 가져온 글의 메타데이터를 표현하는 아티클 엔티티.
 * 핵심 요약, 생각 질문, 관련 자료 목록을 JSON 컬럼으로 함께 보관한다.
 */
@Getter
@Entity
@Table(
        name = "articles",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_articles_publish_date_category",
                columnNames = {"publish_date", "default_category_name"}
        )
)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Article extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "title", length = 200, nullable = false)
    private String title;

    @Column(name = "subtitle", length = 300)
    private String subtitle;

    @Column(name = "default_category_name", length = 50, nullable = false)
    private String defaultCategoryName;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "source_type", length = 20, nullable = false)
    private ArticleSourceType sourceType;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "status", length = 20, nullable = false)
    private ArticleStatus status;

    @Column(name = "publish_date")
    private LocalDate publishDate;

    @Column(name = "estimated_read_minutes", nullable = false)
    private int estimatedReadMinutes;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "key_takeaways_json", columnDefinition = "json", nullable = false)
    private List<String> keyTakeaways = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "reflection_prompts_json", columnDefinition = "json", nullable = false)
    private List<String> reflectionPrompts = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "related_resources_json", columnDefinition = "json", nullable = false)
    private List<RelatedResource> relatedResources = new ArrayList<>();

    /**
     * 사용자가 외부 URL 등에서 가져온 커스텀 아티클을 발행 상태로 생성한다.
     *
     * @param title 아티클 제목
     * @param estimatedReadMinutes 예상 읽기 시간(분, 최소 1분)
     * @return 생성된 커스텀 아티클 엔티티
     */
    public static Article createUserCustom(String title, int estimatedReadMinutes) {
        Article article = new Article();
        article.title = title;
        article.defaultCategoryName = "미분류";
        article.sourceType = ArticleSourceType.USER_CUSTOM;
        article.status = ArticleStatus.PUBLISHED;
        article.publishDate = null;
        article.estimatedReadMinutes = Math.max(1, estimatedReadMinutes);
        return article;
    }

    /**
     * 데일리 큐레이션 또는 자동화 파이프라인(Codex/Dots)으로 생성된 아티클을 생성한다.
     */
    public static Article createCurated(
            String title,
            String subtitle,
            String defaultCategoryName,
            ArticleStatus status,
            LocalDate publishDate,
            int estimatedReadMinutes,
            List<String> keyTakeaways,
            List<String> reflectionPrompts,
            List<RelatedResource> relatedResources
    ) {
        Article article = new Article();
        article.title = title;
        article.subtitle = subtitle;
        article.defaultCategoryName = defaultCategoryName;
        article.sourceType = ArticleSourceType.CURATED;
        article.status = status;
        article.publishDate = publishDate;
        article.estimatedReadMinutes = Math.max(1, estimatedReadMinutes);
        article.keyTakeaways = new ArrayList<>(keyTakeaways);
        article.reflectionPrompts = new ArrayList<>(reflectionPrompts);
        article.relatedResources = new ArrayList<>(relatedResources);
        return article;
    }

    /**
     * 초안·예약 상태의 아티클을 발행 상태({@link ArticleStatus#PUBLISHED})로 전환한다.
     */
    public void publish(LocalDate targetPublishDate) {
        this.status = ArticleStatus.PUBLISHED;
        if (this.publishDate == null && targetPublishDate != null) {
            this.publishDate = targetPublishDate;
        }
    }

    /**
     * 아티클이 현재 독자에게 노출 가능한 발행 상태인지 반환한다.
     *
     * @return {@link ArticleStatus#PUBLISHED}이면 {@code true}
     */
    public boolean isPublished() {
        return this.status == ArticleStatus.PUBLISHED;
    }

    public List<String> getKeyTakeaways() {
        return Collections.unmodifiableList(keyTakeaways);
    }

    public List<String> getReflectionPrompts() {
        return Collections.unmodifiableList(reflectionPrompts);
    }

    public List<RelatedResource> getRelatedResources() {
        return Collections.unmodifiableList(relatedResources);
    }
}
