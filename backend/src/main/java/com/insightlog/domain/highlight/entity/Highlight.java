// Highlight.java
package com.insightlog.domain.highlight.entity;

import com.insightlog.global.common.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.springframework.data.domain.Persistable;

@Getter
@Entity
@Table(name = "highlights")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Highlight extends BaseTimeEntity implements Persistable<Long> {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "article_id", nullable = false)
    private Long articleId;

    @Column(name = "block_id", nullable = false)
    private Long blockId;

    @Column(name = "client_key", length = 64, nullable = false)
    private String clientKey;

    @Column(name = "start_offset", nullable = false)
    private int startOffset;

    @Column(name = "end_offset", nullable = false)
    private int endOffset;

    @JdbcTypeCode(SqlTypes.LONGVARCHAR)
    @Column(name = "selected_text", columnDefinition = "TEXT", nullable = false)
    private String selectedText;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "color_code", length = 20, nullable = false)
    private HighlightColor colorCode;

    @JdbcTypeCode(SqlTypes.LONGVARCHAR)
    @Column(name = "inline_memo", columnDefinition = "TEXT")
    private String inlineMemo;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 1L;

    public static Highlight create(
            Long userId,
            Long articleId,
            Long blockId,
            String clientKey,
            int startOffset,
            int endOffset,
            String selectedText,
            String inlineMemo
    ) {
        Highlight highlight = new Highlight();
        highlight.userId = userId;
        highlight.articleId = articleId;
        highlight.blockId = blockId;
        highlight.clientKey = clientKey;
        highlight.startOffset = startOffset;
        highlight.endOffset = endOffset;
        highlight.selectedText = selectedText;
        highlight.colorCode = HighlightColor.YELLOW;
        highlight.inlineMemo = inlineMemo;
        highlight.version = 1L;
        return highlight;
    }

    public void updateMemo(String memo) {
        this.inlineMemo = memo;
    }

    @Override
    @Transient
    public boolean isNew() {
        return this.id == null;
    }
}

/*
    ighlight (domain/highlight/entity/) — @Version 초기값 1 함정 해결
이 엔티티가 이번 Step 2에서 가장 중요한 JPA 내부 동작 학습 포인트입니다.

함정 1 (CHECK (version >= 1) 충돌): @Version private Long version;을 null로 두면 Hibernate는 첫 persist() 시 0L로 시드합니다. 그러면 MySQL의 chk_highlights_version (version >= 1) 제약에 걸려 INSERT가 즉시 실패합니다.

함정 2 (save()의 merge() 오동작): 그렇다고 private Long version = 1L;만 추가하면, Spring Data JPA의 SimpleJpaRepository.save()는 새 엔티티 판별(isNew()) 시 @Id보다 @Version을 먼저 검사해 version != null을 기존 엔티티로 오판하고 persist() 대신 merge()를 호출합니다.

정답 패턴: Persistable<Long>을 구현해 isNew()를 this.id == null로 명시하면, save()가 정확히 persist()를 호출하고 Hibernate는 이미 채워진 version = 1L을 그대로 유지한 채 INSERT합니다. 이후 PATCH 수정 시 자동으로 version = 2가 되며 PRD 계약과 정확히 일치합니다.
 */