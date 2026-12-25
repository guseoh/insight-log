package com.insightlog.domain.highlight.entity;

import com.insightlog.global.common.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import jakarta.persistence.Version;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.springframework.data.domain.Persistable;

/**
 * 단일 본문 문단 내 UTF-16 오프셋 범위의 형광펜 표시와 선택적 주석을 저장하는 엔티티.
 * DB 제약({@code version >= 1}) 및 API 초기 버전 계약을 유지하기 위해 {@link Persistable}로 신규 여부를 판별한다.
 */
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

    /**
     * MVP 기본 색상({@link HighlightColor#YELLOW})과 초기 버전({@code 1L})으로 하이라이트를 생성한다.
     */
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
        return create(
                userId,
                articleId,
                blockId,
                clientKey,
                startOffset,
                endOffset,
                selectedText,
                HighlightColor.YELLOW,
                inlineMemo
        );
    }

    /**
     * 지정된 색상(null 시 {@link HighlightColor#YELLOW})과 초기 버전({@code 1L})으로 하이라이트를 생성한다.
     *
     * @param userId 사용자 ID
     * @param articleId 아티클 ID
     * @param blockId 본문 블록 ID
     * @param clientKey 멱등성 보장용 클라이언트 요청 키
     * @param startOffset 문단 내 UTF-16 시작 오프셋(포함)
     * @param endOffset 문단 내 UTF-16 종료 오프셋(제외)
     * @param selectedText 선택된 원문 구절
     * @param colorCode 하이라이트 색상(null 허용, 기본 YELLOW)
     * @param inlineMemo 정규화된 선택적 주석(null 허용)
     * @return 신규 하이라이트 엔티티
     */
    public static Highlight create(
            Long userId,
            Long articleId,
            Long blockId,
            String clientKey,
            int startOffset,
            int endOffset,
            String selectedText,
            HighlightColor colorCode,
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
        highlight.colorCode = colorCode == null ? HighlightColor.YELLOW : colorCode;
        highlight.inlineMemo = inlineMemo;
        highlight.version = 1L;
        return highlight;
    }

    /**
     * 형광펜 표시를 유지한 채 인라인 주석을 수정하거나 제거({@code null})한다.
     *
     * @param memo 정규화된 주석 텍스트(null 허용)
     */
    public void updateMemo(String memo) {
        this.inlineMemo = memo;
    }

    /**
     * 형광펜 색상을 변경한다.
     *
     * @param colorCode 새 색상 코드
     */
    public void updateColor(HighlightColor colorCode) {
        if (colorCode != null) {
            this.colorCode = colorCode;
        }
    }

    @Override
    @Transient
    public boolean isNew() {
        return this.id == null;
    }
}
