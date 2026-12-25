package com.insightlog.domain.archive;

import com.insightlog.global.auth.CurrentUserProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.insightlog.global.common.KstTimeConverter;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.web.bind.annotation.RequestParam;

/** 현재 사용자의 독서 현황을 서재 페이지와 독립적으로 조회한다. */
@RestController
@RequestMapping("/api/v1/archive")
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ArchiveController {
    private final JdbcClient jdbc;
    private final CurrentUserProvider users;

    /** 완독 여부와 현재 문단까지의 비율을 나타낸다. */
    public record Progress(String articleId, String status, int percent) {}

    @GetMapping("/progress")
    public List<Progress> progress() {
        return jdbc.sql("""
                SELECT s.article_id, s.reading_status, s.last_block_id,
                       COUNT(b.id) total, SUM(CASE WHEN b.block_order <= pos.block_order THEN 1 ELSE 0 END) reached
                FROM user_article_states s
                LEFT JOIN article_blocks pos ON pos.id = s.last_block_id AND pos.article_id = s.article_id
                LEFT JOIN article_blocks b ON b.article_id = s.article_id
                WHERE s.user_id = :user
                GROUP BY s.article_id, s.reading_status, s.last_block_id
                """).param("user", users.getCurrentUserId())
                .query((rs, row) -> {
                    boolean done = "COMPLETED".equals(rs.getString("reading_status"));
                    int total = rs.getInt("total");
                    int reached = rs.getInt("reached");
                    return new Progress(rs.getString("article_id"),
                            done ? "COMPLETED" : reached == 0 ? "UNREAD" : "IN_PROGRESS",
                            done ? 100 : total == 0 ? 0 : Math.min(99, 100 * reached / total));
                }).list();
    }

    /** 원문 이동에 필요한 식별자와 사용자 주석. */
    public record Passage(String highlightId, String articleId, String articleTitle, String blockId,
                          String selectedText, String inlineMemo, String color, OffsetDateTime createdAt) {}

    @GetMapping("/passages")
    public List<Passage> passages(@RequestParam(defaultValue = "false") boolean revisit) {
        String sql = """
                SELECT h.id, h.article_id, a.title, h.block_id, h.selected_text, h.inline_memo,
                       h.color_code, h.created_at
                FROM highlights h JOIN articles a ON a.id = h.article_id
                WHERE h.user_id = :user AND a.status = 'PUBLISHED'
                """;
        sql += revisit ? " ORDER BY h.created_at ASC, h.id ASC LIMIT 20"
                       : " ORDER BY h.created_at DESC, h.id DESC";
        return jdbc.sql(sql).param("user", users.getCurrentUserId())
                .query((rs, row) -> new Passage(rs.getString("id"), rs.getString("article_id"),
                        rs.getString("title"), rs.getString("block_id"), rs.getString("selected_text"),
                        rs.getString("inline_memo"), rs.getString("color_code"),
                        KstTimeConverter.toOffsetDateTime(rs.getObject("created_at", LocalDateTime.class))))
                .list();
    }
}
