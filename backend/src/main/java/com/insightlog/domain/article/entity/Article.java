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
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Getter
@Entity
@Table(name = "articles")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Article extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "title", length = 200, nullable = false)
    private String title;

    @Column(name = "subtitle", length = 300)
    private String subTitle;

    @Column(name = "default_category_name", length = 50, nullable = false)
    private String defaultCategoryName;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "source_type", length = 20, nullable = false)
    private ArticleSourceType sourceType;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    private ArticleStatus status;

    @Column(name = "publish_date", unique = true)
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
}


/*
    @JdbcTypeCode
    - Hibernate가 엔티티 필드를 DB에 저장하고 읽을 때 사용할 JDBC 타입을 지정하는 타입이다.
 */