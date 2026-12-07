package com.insightlog.domain.article.entity;

import com.insightlog.global.common.BaseCreatedEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Getter
@Entity
@Table(name = "article_blocks")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ArticleBlock extends BaseCreatedEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "article_id", nullable = false)
    private Article article;

    @Column(name = "block_order", nullable = false)
    private int blockOrder;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "block_type", length = 20, nullable = false)
    private BlockType blockType;

    @JdbcTypeCode(SqlTypes.LONGVARCHAR)
    @Column(name = "content_text", columnDefinition = "TEXT", nullable = false)
    private String contentText;

    public static ArticleBlock create(Article article, int blockOrder, BlockType blockType, String contentText) {
        ArticleBlock block = new ArticleBlock();
        block.article = article;
        block.blockOrder = blockOrder;
        block.blockType = blockType;
        block.contentText = contentText;
        return block;
    }

}
