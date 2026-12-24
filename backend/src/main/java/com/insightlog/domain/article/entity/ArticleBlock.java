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

/**
 * 아티클 본문을 구성하는 불변 문단 블록 엔티티.
 * 발행·저장 이후 본문을 변경하지 않아 하이라이트의 UTF-16 오프셋 정합성을 보장한다.
 */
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

    /**
     * 지정된 아티클에 속하는 새 본문 블록을 생성한다.
     *
     * @param article 소속 아티클
     * @param blockOrder 글 내 문단 순서(0 이상)
     * @param blockType 문단 블록 유형
     * @param contentText UTF-16 오프셋 기준 본문 텍스트
     * @return 생성된 본문 블록 엔티티
     */
    public static ArticleBlock create(Article article, int blockOrder, BlockType blockType, String contentText) {
        ArticleBlock block = new ArticleBlock();
        block.article = article;
        block.blockOrder = blockOrder;
        block.blockType = blockType;
        block.contentText = contentText;
        return block;
    }
}
