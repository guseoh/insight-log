package com.insightlog.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Step 3 서재 등록({@code mode: SEED}), Keyset 커서 페이징, QueryDSL 2-쿼리 통합 검색(글당 1카드 + 원문 순서 발췌),
 * 동시성 및 MySQL {@code EXPLAIN} 인덱스를 검증하는 통합 테스트.
 */
@SpringBootTest
@AutoConfigureMockMvc
class Step3LibraryIntegrationTest {

    private static final long SEED_USER_ID = 1L;
    private static final long SEED_ARTICLE_ID = 2L;
    private static final long TEST_ARTICLE_1 = 1L;
    private static final long TEST_ARTICLE_3 = 3L;
    private static final long TEST_ARTICLE_4 = 4L;
    private static final long SCHEDULED_ARTICLE_ID = 5L;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @AfterEach
    void cleanup() {
        jdbcTemplate.update(
                "DELETE FROM learning_activity_logs WHERE user_id = ? AND target_type = 'ARTICLE' AND target_id IN (?, ?, ?)",
                SEED_USER_ID, TEST_ARTICLE_1, TEST_ARTICLE_3, TEST_ARTICLE_4
        );
        jdbcTemplate.update(
                "DELETE FROM highlights WHERE user_id = ? AND article_id IN (?, ?, ?)",
                SEED_USER_ID, TEST_ARTICLE_1, TEST_ARTICLE_3, TEST_ARTICLE_4
        );
        jdbcTemplate.update(
                "DELETE FROM library_entries WHERE user_id = ? AND (article_id IN (?, ?, ?) OR url_key_hash LIKE 'step3-test-%')",
                SEED_USER_ID, TEST_ARTICLE_1, TEST_ARTICLE_3, TEST_ARTICLE_4
        );
        jdbcTemplate.update(
                "DELETE FROM user_article_states WHERE user_id = ? AND article_id IN (?, ?, ?)",
                SEED_USER_ID, TEST_ARTICLE_1, TEST_ARTICLE_3, TEST_ARTICLE_4
        );
    }

    @Test
    void seedEntryCreationIsIdempotentAndHandlesConcurrency() throws Exception {
        mockMvc.perform(post("/api/v1/library/entries")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mode\":\"SEED\",\"articleId\":\"5\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("ARTICLE_NOT_FOUND"));

        mockMvc.perform(post("/api/v1/library/entries")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mode\":\"SEED\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        String body = "{\"mode\":\"SEED\",\"articleId\":\"1\"}";
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        try {
            List<Callable<Integer>> tasks = List.of(
                    () -> postSeedStatus(body, ready, start),
                    () -> postSeedStatus(body, ready, start)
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
            assertThat(statuses).containsExactlyInAnyOrder(201, 200);
        } finally {
            executor.shutdownNow();
        }

        // 재호출 시 200 OK 멱등
        mockMvc.perform(post("/api/v1/library/entries")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.created").value(false))
                .andExpect(jsonPath("$.entry.articleId").value("1"));
    }

    @Test
    void cursorPagingWalksAllItemsWithoutDuplicatesOrGapsAndFiltersByKind() throws Exception {
        LocalDateTime base = LocalDateTime.now().minusMinutes(10);
        insertLibraryEntry(TEST_ARTICLE_1, "READER", null, "테세우스의 배", base.plusSeconds(3));
        insertLibraryEntry(TEST_ARTICLE_3, "READER", null, "인쇄술과 공론장", base.plusSeconds(2));
        insertLibraryEntry(TEST_ARTICLE_4, "READER", null, "공유지의 비극", base.plusSeconds(1));
        insertLibraryEntry(null, "LINK", "step3-test-link-1", "나중에 읽을 외부 링크", base.plusSeconds(2));

        List<String> collectedIds = new ArrayList<>();
        String cursor = null;
        int pages = 0;
        do {
            var request = get("/api/v1/library/entries").param("kind", "ALL").param("size", "2");
            if (cursor != null) {
                request.param("cursor", cursor);
            }
            MvcResult result = mockMvc.perform(request)
                    .andExpect(status().isOk())
                    .andReturn();
            JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
            for (JsonNode item : root.get("items")) {
                collectedIds.add(item.get("entryId").asText());
            }
            boolean hasNext = root.get("hasNext").asBoolean();
            cursor = hasNext ? root.get("nextCursor").asText() : null;
            pages += 1;
        } while (cursor != null);

        Set<String> uniqueIds = new HashSet<>(collectedIds);
        assertThat(collectedIds).hasSize(5); // seed(1) + 4 inserted
        assertThat(uniqueIds).hasSize(5);
        assertThat(pages).isEqualTo(3);

        mockMvc.perform(get("/api/v1/library/entries").param("kind", "LINK"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].entryKind").value("LINK"))
                .andExpect(jsonPath("$.items[0].title").value("나중에 읽을 외부 링크"));

        mockMvc.perform(get("/api/v1/library/entries").param("cursor", "broken-cursor"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_CURSOR"));

        mockMvc.perform(get("/api/v1/library/entries").param("size", "100"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void twoQuerySearchReturnsOneCardPerArticleWithMatchesInBlockOrder() throws Exception {
        insertLibraryEntry(TEST_ARTICLE_1, "READER", null, "테세우스의 배: 검색키워드제목", LocalDateTime.now());
        insertLibraryEntry(null, "LINK", "step3-test-link-2", "검색키워드링크 카드", LocalDateTime.now().minusSeconds(5));

        long block1 = findBlockId(TEST_ARTICLE_1, 1);
        long block2 = findBlockId(TEST_ARTICLE_1, 2);
        long block4 = findBlockId(TEST_ARTICLE_1, 4);

        // 의도적으로 역순(4 -> 1 -> 2) 삽입해 응답 정렬(1 -> 2 -> 4)을 검증
        insertHighlight(TEST_ARTICLE_1, block4, 0, 2, "이 ", "메모에 검색키워드 포함 4번");
        insertHighlight(TEST_ARTICLE_1, block1, 0, 2, "고대", "메모에 검색키워드 포함 1번");
        insertHighlight(TEST_ARTICLE_1, block2, 0, 4, "17세기", "메모에 검색키워드 포함 2번");

        MvcResult result = mockMvc.perform(get("/api/v1/library/entries").param("q", "검색키워드"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andReturn();

        JsonNode items = objectMapper.readTree(result.getResponse().getContentAsString()).get("items");
        JsonNode readerCard = items.get(0);
        assertThat(readerCard.get("articleId").asText()).isEqualTo("1");
        assertThat(readerCard.get("matchedInTitle").asBoolean()).isTrue();
        assertThat(readerCard.get("highlightCount").asLong()).isEqualTo(3L);

        JsonNode matches = readerCard.get("matches");
        assertThat(matches).hasSize(3);
        assertThat(matches.get(0).get("blockOrder").asInt()).isEqualTo(1);
        assertThat(matches.get(1).get("blockOrder").asInt()).isEqualTo(2);
        assertThat(matches.get(2).get("blockOrder").asInt()).isEqualTo(4);

        JsonNode linkCard = items.get(1);
        assertThat(linkCard.get("entryKind").asText()).isEqualTo("LINK");
        assertThat(linkCard.get("matchedInTitle").asBoolean()).isTrue();
        assertThat(linkCard.get("matches")).isEmpty();

        // 시드(2번) 글의 주석 텍스트 검색 검증
        mockMvc.perform(get("/api/v1/library/entries").param("q", "영화표를"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].articleId").value(String.valueOf(SEED_ARTICLE_ID)))
                .andExpect(jsonPath("$.items[0].matchedInTitle").value(false))
                .andExpect(jsonPath("$.items[0].matches[0].selectedText").value("매몰비용"));
    }

    @Test
    void libraryCursorQueriesUseExpectedIndexesWithoutFilesort() {
        List<Map<String, Object>> allPlan = jdbcTemplate.queryForList(
                """
                EXPLAIN SELECT id, article_id, title, last_activity_at
                FROM library_entries
                WHERE user_id = 1
                ORDER BY last_activity_at DESC, id DESC
                LIMIT 21
                """
        );
        assertThat(allPlan).isNotEmpty();
        assertThat(String.valueOf(allPlan.get(0).get("possible_keys")))
                .contains("idx_library_entries_user_activity");
        assertThat(String.valueOf(allPlan.get(0).get("Extra"))).doesNotContain("Using filesort");

        List<Map<String, Object>> kindPlan = jdbcTemplate.queryForList(
                """
                EXPLAIN SELECT id, article_id, title, last_activity_at
                FROM library_entries
                WHERE user_id = 1 AND entry_kind = 'READER'
                ORDER BY last_activity_at DESC, id DESC
                LIMIT 21
                """
        );
        assertThat(kindPlan).isNotEmpty();
        assertThat(String.valueOf(kindPlan.get(0).get("possible_keys")))
                .contains("idx_library_entries_user_kind_activity");
        assertThat(String.valueOf(kindPlan.get(0).get("Extra"))).doesNotContain("Using filesort");
    }

    private int postSeedStatus(String body, CountDownLatch ready, CountDownLatch start) throws Exception {
        ready.countDown();
        start.await(5, TimeUnit.SECONDS);
        return mockMvc.perform(post("/api/v1/library/entries")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andReturn()
                .getResponse()
                .getStatus();
    }

    private void insertLibraryEntry(
            Long articleId,
            String kind,
            String urlHash,
            String title,
            LocalDateTime lastActivityAt
    ) {
        String sourceUrl = "LINK".equals(kind) ? "https://example.com/" + urlHash : null;
        jdbcTemplate.update(
                """
                INSERT INTO library_entries
                    (user_id, article_id, entry_kind, source_url, normalized_url, url_key_hash, title, last_activity_at, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                SEED_USER_ID, articleId, kind, sourceUrl, sourceUrl, urlHash, title,
                lastActivityAt, lastActivityAt, lastActivityAt
        );
    }

    private void insertHighlight(
            long articleId,
            long blockId,
            int startOffset,
            int endOffset,
            String selectedText,
            String inlineMemo
    ) {
        LocalDateTime now = LocalDateTime.now();
        jdbcTemplate.update(
                """
                INSERT INTO highlights
                    (user_id, article_id, block_id, client_key, start_offset, end_offset, selected_text, color_code, inline_memo, version, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'YELLOW', ?, 1, ?, ?)
                """,
                SEED_USER_ID, articleId, blockId, UUID.randomUUID().toString(),
                startOffset, endOffset, selectedText, inlineMemo, now, now
        );
    }

    private long findBlockId(long articleId, int blockOrder) {
        Long id = jdbcTemplate.queryForObject(
                "SELECT id FROM article_blocks WHERE article_id = ? AND block_order = ?",
                Long.class, articleId, blockOrder
        );
        assertThat(id).isNotNull();
        return id;
    }
}
