package com.insightlog.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Step 2 전체 API 계약, GET 순수성, 멱등성, 낙관적 락({@code 412}/{@code 428}),
 * 멀티스레드 동시성 및 MySQL {@code EXPLAIN} 인덱스 사용을 검증하는 통합 테스트.
 */
@SpringBootTest
@AutoConfigureMockMvc
class Step2ApiIntegrationTest {

    private static final long SEED_USER_ID = 1L;
    private static final long SEED_ARTICLE_WITH_NO_LIBRARY = 1L;
    private static final long CONCURRENCY_ARTICLE_ID = 3L;
    private static final long SCHEDULED_ARTICLE_ID = 5L;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @AfterEach
    void cleanupCreatedTestRows() {
        jdbcTemplate.update(
                "DELETE FROM learning_activity_logs WHERE user_id = ? AND target_type = 'ARTICLE' AND target_id IN (?, ?)",
                SEED_USER_ID, SEED_ARTICLE_WITH_NO_LIBRARY, CONCURRENCY_ARTICLE_ID
        );
        jdbcTemplate.update(
                "DELETE FROM highlights WHERE user_id = ? AND article_id IN (?, ?)",
                SEED_USER_ID, SEED_ARTICLE_WITH_NO_LIBRARY, CONCURRENCY_ARTICLE_ID
        );
        jdbcTemplate.update(
                "DELETE FROM library_entries WHERE user_id = ? AND article_id IN (?, ?)",
                SEED_USER_ID, SEED_ARTICLE_WITH_NO_LIBRARY, CONCURRENCY_ARTICLE_ID
        );
        jdbcTemplate.update(
                "DELETE FROM user_article_states WHERE user_id = ? AND article_id IN (?, ?)",
                SEED_USER_ID, SEED_ARTICLE_WITH_NO_LIBRARY, CONCURRENCY_ARTICLE_ID
        );
    }

    @Test
    void homeReturnsSeedDataWithStringIdsAndKstTimestamps() throws Exception {
        mockMvc.perform(get("/api/v1/home"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.featuredArticle.id").value("1"))
                .andExpect(jsonPath("$.featuredArticle.relatedResourceCount").value(3))
                .andExpect(jsonPath("$.resumeEntry.articleId").value("2"))
                .andExpect(jsonPath("$.resumeEntry.lastActivityAt").value(org.hamcrest.Matchers.endsWith("+09:00")))
                .andExpect(jsonPath("$.recentHighlights").isArray())
                .andExpect(jsonPath("$.recentHighlights[0].highlightId").isString())
                .andExpect(jsonPath("$.recentHighlights[0].selectedText").isString());
    }

    @Test
    void getArticleIsPureReadAndHidesScheduledArticles() throws Exception {
        int beforeEntries = countRows("library_entries", SEED_ARTICLE_WITH_NO_LIBRARY);
        int beforeStates = countRows("user_article_states", SEED_ARTICLE_WITH_NO_LIBRARY);

        mockMvc.perform(get("/api/v1/articles/{id}", SEED_ARTICLE_WITH_NO_LIBRARY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.article.id").value("1"))
                .andExpect(jsonPath("$.libraryEntry").isEmpty())
                .andExpect(jsonPath("$.readingState").isEmpty())
                .andExpect(jsonPath("$.blocks.length()").value(5))
                .andExpect(jsonPath("$.article.relatedResources.length()").value(3));

        assertThat(countRows("library_entries", SEED_ARTICLE_WITH_NO_LIBRARY)).isEqualTo(beforeEntries);
        assertThat(countRows("user_article_states", SEED_ARTICLE_WITH_NO_LIBRARY)).isEqualTo(beforeStates);

        mockMvc.perform(get("/api/v1/articles/{id}", SCHEDULED_ARTICLE_ID))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("ARTICLE_NOT_FOUND"));
    }

    @Test
    void readingPositionUpdatesWithoutCreatingLibraryEntryAndRejectsForeignBlock() throws Exception {
        long article1Block1 = findBlockId(SEED_ARTICLE_WITH_NO_LIBRARY, 1);
        long article2Block1 = findBlockId(2L, 1);

        mockMvc.perform(put("/api/v1/articles/{id}/reading-position", SEED_ARTICLE_WITH_NO_LIBRARY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("blockId", String.valueOf(article2Block1)))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("BLOCK_ARTICLE_MISMATCH"));

        mockMvc.perform(put("/api/v1/articles/{id}/reading-position", SEED_ARTICLE_WITH_NO_LIBRARY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("blockId", String.valueOf(article1Block1)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.articleId").value("1"))
                .andExpect(jsonPath("$.lastBlockId").value(String.valueOf(article1Block1)))
                .andExpect(jsonPath("$.lastReadAt").value(org.hamcrest.Matchers.endsWith("+09:00")));

        assertThat(countRows("user_article_states", SEED_ARTICLE_WITH_NO_LIBRARY)).isEqualTo(1);
        assertThat(countRows("library_entries", SEED_ARTICLE_WITH_NO_LIBRARY)).isZero();
    }

    @Test
    void highlightLifecycleCoversIdempotencyOverlapOptimisticLockAndDelete() throws Exception {
        long blockId = findBlockId(SEED_ARTICLE_WITH_NO_LIBRARY, 3);
        String blockText = jdbcTemplate.queryForObject(
                "SELECT content_text FROM article_blocks WHERE id = ?", String.class, blockId
        );
        assertThat(blockText).isNotNull();
        String snippet = "동일하다고";
        int start = blockText.indexOf(snippet);
        int end = start + snippet.length();
        String clientKey = UUID.randomUUID().toString();

        String createBody = objectMapper.writeValueAsString(Map.of(
                "blockId", String.valueOf(blockId),
                "clientKey", clientKey,
                "startOffset", start,
                "endOffset", end,
                "selectedText", snippet,
                "inlineMemo", "  초기 주석  "
        ));

        // 1. 신규 생성 (201 + ETag "1" + 시드 서재 자동 연결)
        MvcResult createdResult = mockMvc.perform(post("/api/v1/articles/{id}/highlights", SEED_ARTICLE_WITH_NO_LIBRARY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isCreated())
                .andExpect(header().string(HttpHeaders.ETAG, "\"1\""))
                .andExpect(jsonPath("$.inlineMemo").value("초기 주석"))
                .andExpect(jsonPath("$.version").value(1))
                .andReturn();

        JsonNode createdJson = objectMapper.readTree(createdResult.getResponse().getContentAsString());
        String highlightId = createdJson.get("id").asText();
        assertThat(countRows("library_entries", SEED_ARTICLE_WITH_NO_LIBRARY)).isEqualTo(1);

        // 2. 동일 clientKey 재요청 -> 200 멱등 반환
        mockMvc.perform(post("/api/v1/articles/{id}/highlights", SEED_ARTICLE_WITH_NO_LIBRARY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ETAG, "\"1\""))
                .andExpect(jsonPath("$.id").value(highlightId));

        // 3. 동일 clientKey 상이 범위 -> 409 HIGHLIGHT_CLIENT_KEY_CONFLICT
        mockMvc.perform(post("/api/v1/articles/{id}/highlights", SEED_ARTICLE_WITH_NO_LIBRARY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "blockId", String.valueOf(blockId),
                                "clientKey", clientKey,
                                "startOffset", 0,
                                "endOffset", 3,
                                "selectedText", blockText.substring(0, 3)
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("HIGHLIGHT_CLIENT_KEY_CONFLICT"));

        // 4. 겹치는 오프셋 -> 409 HIGHLIGHT_OVERLAP
        mockMvc.perform(post("/api/v1/articles/{id}/highlights", SEED_ARTICLE_WITH_NO_LIBRARY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "blockId", String.valueOf(blockId),
                                "clientKey", UUID.randomUUID().toString(),
                                "startOffset", start + 1,
                                "endOffset", end + 2,
                                "selectedText", blockText.substring(start + 1, end + 2)
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("HIGHLIGHT_OVERLAP"));

        // 5. PATCH If-Match 누락 -> 428
        mockMvc.perform(patch("/api/v1/highlights/{id}", highlightId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"inlineMemo\":\"변경\"}"))
                .andExpect(status().isPreconditionRequired())
                .andExpect(jsonPath("$.code").value("IF_MATCH_REQUIRED"));

        // 6. PATCH 정상 수정 -> 200 + ETag "2"
        mockMvc.perform(patch("/api/v1/highlights/{id}", highlightId)
                        .header(HttpHeaders.IF_MATCH, "\"1\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"inlineMemo\":\"수정된 주석\"}"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ETAG, "\"2\""))
                .andExpect(jsonPath("$.inlineMemo").value("수정된 주석"))
                .andExpect(jsonPath("$.version").value(2));

        // 7. PATCH 구버전 충돌 -> 412 + details.currentVersion
        mockMvc.perform(patch("/api/v1/highlights/{id}", highlightId)
                        .header(HttpHeaders.IF_MATCH, "\"1\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"inlineMemo\":\"덮어쓰기\"}"))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.code").value("HIGHLIGHT_VERSION_CONFLICT"))
                .andExpect(jsonPath("$.details.currentVersion").value(2));

        // 8. 주석만 제거 (공백 문자열 -> null, 형광펜 유지)
        mockMvc.perform(patch("/api/v1/highlights/{id}", highlightId)
                        .header(HttpHeaders.IF_MATCH, "\"2\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"inlineMemo\":\"   \"}"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ETAG, "\"3\""))
                .andExpect(jsonPath("$.inlineMemo").isEmpty());

        // 9. DELETE 구버전 충돌 -> 412
        mockMvc.perform(delete("/api/v1/highlights/{id}", highlightId)
                        .header(HttpHeaders.IF_MATCH, "\"1\""))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.code").value("HIGHLIGHT_VERSION_CONFLICT"));

        // 10. DELETE 정상 -> 204, 재삭제 -> 404
        mockMvc.perform(delete("/api/v1/highlights/{id}", highlightId)
                        .header(HttpHeaders.IF_MATCH, "\"3\""))
                .andExpect(status().isNoContent());

        mockMvc.perform(delete("/api/v1/highlights/{id}", highlightId))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("HIGHLIGHT_NOT_FOUND"));
    }

    @Test
    void concurrentFirstHighlightCreationSerializesCleanly() throws Exception {
        long blockId = findBlockId(CONCURRENCY_ARTICLE_ID, 1);
        String blockText = jdbcTemplate.queryForObject(
                "SELECT content_text FROM article_blocks WHERE id = ?", String.class, blockId
        );
        assertThat(blockText).isNotNull();
        String snippet = "인쇄술";
        int start = blockText.indexOf(snippet);
        int end = start + snippet.length();

        String sharedKey = UUID.randomUUID().toString();
        String payload = objectMapper.writeValueAsString(Map.of(
                "blockId", String.valueOf(blockId),
                "clientKey", sharedKey,
                "startOffset", start,
                "endOffset", end,
                "selectedText", snippet
        ));

        List<Integer> sameKeyStatuses = runConcurrently(payload, payload);
        assertThat(sameKeyStatuses).containsExactlyInAnyOrder(201, 200);
        assertThat(countRows("highlights", CONCURRENCY_ARTICLE_ID)).isEqualTo(1);
        assertThat(countRows("library_entries", CONCURRENCY_ARTICLE_ID)).isEqualTo(1);

        // cleanup before overlap race test
        cleanupCreatedTestRows();

        String overlapA = objectMapper.writeValueAsString(Map.of(
                "blockId", String.valueOf(blockId),
                "clientKey", UUID.randomUUID().toString(),
                "startOffset", start,
                "endOffset", end + 2,
                "selectedText", blockText.substring(start, end + 2)
        ));
        String overlapB = objectMapper.writeValueAsString(Map.of(
                "blockId", String.valueOf(blockId),
                "clientKey", UUID.randomUUID().toString(),
                "startOffset", start + 1,
                "endOffset", end + 3,
                "selectedText", blockText.substring(start + 1, end + 3)
        ));

        List<Integer> overlapStatuses = runConcurrently(overlapA, overlapB);
        assertThat(overlapStatuses).containsExactlyInAnyOrder(201, 409);
        assertThat(countRows("highlights", CONCURRENCY_ARTICLE_ID)).isEqualTo(1);
    }

    @Test
    void criticalQueriesUseExpectedIndexesWithoutFilesort() {
        List<Map<String, Object>> resumePlan = jdbcTemplate.queryForList(
                """
                EXPLAIN SELECT id, article_id, title, last_activity_at
                FROM library_entries
                WHERE user_id = 1 AND entry_kind = 'READER'
                ORDER BY last_activity_at DESC, id DESC
                LIMIT 1
                """
        );
        assertNoFilesort(resumePlan);

        List<Map<String, Object>> recentPlan = jdbcTemplate.queryForList(
                """
                EXPLAIN SELECT id, article_id, block_id, selected_text, inline_memo, created_at
                FROM highlights
                WHERE user_id = 1
                ORDER BY created_at DESC, id DESC
                LIMIT 5
                """
        );
        assertNoFilesort(recentPlan);

        long blockId = findBlockId(2L, 2);
        List<Map<String, Object>> overlapPlan = jdbcTemplate.queryForList(
                """
                EXPLAIN SELECT 1
                FROM highlights
                WHERE user_id = 1 AND article_id = 2 AND block_id = ?
                  AND start_offset < 10 AND end_offset > 0
                LIMIT 1
                """,
                blockId
        );
        assertThat(overlapPlan).isNotEmpty();
        Map<String, Object> row = overlapPlan.get(0);
        assertThat(String.valueOf(row.get("possible_keys"))).contains("idx_highlights_user_article_block_offset");
        assertThat(String.valueOf(row.get("type"))).isNotEqualTo("ALL");
        assertThat(String.valueOf(row.get("Extra"))).doesNotContain("Using filesort");

        List<Map<String, Object>> coveringPlan = jdbcTemplate.queryForList(
                """
                EXPLAIN SELECT 1
                FROM highlights FORCE INDEX (idx_highlights_user_article_block_offset)
                WHERE user_id = 1 AND article_id = 2 AND block_id = ?
                  AND start_offset < 10 AND end_offset > 0
                LIMIT 1
                """,
                blockId
        );
        assertThat(coveringPlan).isNotEmpty();
        assertThat(String.valueOf(coveringPlan.get(0).get("key")))
                .isEqualTo("idx_highlights_user_article_block_offset");
        assertThat(String.valueOf(coveringPlan.get(0).get("Extra"))).contains("Using index");
    }

    private List<Integer> runConcurrently(String bodyA, String bodyB) throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        try {
            List<Callable<Integer>> tasks = List.of(
                    () -> postHighlightStatus(CONCURRENCY_ARTICLE_ID, bodyA, ready, start),
                    () -> postHighlightStatus(CONCURRENCY_ARTICLE_ID, bodyB, ready, start)
            );
            List<Future<Integer>> futures = new ArrayList<>();
            for (Callable<Integer> task : tasks) {
                futures.add(executor.submit(task));
            }
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> future : futures) {
                statuses.add(future.get(15, TimeUnit.SECONDS));
            }
            return statuses;
        } finally {
            executor.shutdownNow();
        }
    }

    private int postHighlightStatus(long articleId, String body, CountDownLatch ready, CountDownLatch start)
            throws Exception {
        ready.countDown();
        start.await(5, TimeUnit.SECONDS);
        return mockMvc.perform(post("/api/v1/articles/{id}/highlights", articleId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andReturn()
                .getResponse()
                .getStatus();
    }

    private long findBlockId(long articleId, int blockOrder) {
        Long id = jdbcTemplate.queryForObject(
                "SELECT id FROM article_blocks WHERE article_id = ? AND block_order = ?",
                Long.class, articleId, blockOrder
        );
        assertThat(id).isNotNull();
        return id;
    }

    private int countRows(String table, long articleId) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM " + table + " WHERE user_id = ? AND article_id = ?",
                Integer.class, SEED_USER_ID, articleId
        );
        return count == null ? 0 : count;
    }

    private void assertNoFilesort(List<Map<String, Object>> plan) {
        assertThat(plan).isNotEmpty();
        String extra = String.valueOf(plan.get(0).get("Extra"));
        assertThat(extra).doesNotContain("Using filesort");
    }
}
