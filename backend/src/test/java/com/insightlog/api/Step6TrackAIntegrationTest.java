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

import java.nio.charset.StandardCharsets;
import java.util.UUID;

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
 * Step 6 트랙 A 확장 기능(커스텀 카테고리 CRUD·연결 해제, 서재 카테고리 필터,
 * 아티클 완독 토글, 4색 하이라이트 및 주석 보존 PATCH, 활동 로그 적재, Markdown 내보내기)을 검증하는 통합 테스트.
 */
@SpringBootTest
@AutoConfigureMockMvc
class Step6TrackAIntegrationTest {

    private static final long SEED_USER_ID = 1L;
    private static final long TEST_ARTICLE_ID = 1L;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @AfterEach
    void cleanup() {
        jdbcTemplate.update(
                "DELETE FROM learning_activity_logs WHERE user_id = ? AND target_type = 'ARTICLE' AND target_id = ?",
                SEED_USER_ID, TEST_ARTICLE_ID
        );
        jdbcTemplate.update(
                "DELETE FROM highlights WHERE user_id = ? AND article_id = ?",
                SEED_USER_ID, TEST_ARTICLE_ID
        );
        jdbcTemplate.update(
                "DELETE FROM library_entries WHERE user_id = ? AND article_id = ?",
                SEED_USER_ID, TEST_ARTICLE_ID
        );
        jdbcTemplate.update(
                "DELETE FROM user_article_states WHERE user_id = ? AND article_id = ?",
                SEED_USER_ID, TEST_ARTICLE_ID
        );
        jdbcTemplate.update(
                "DELETE FROM categories WHERE user_id = ? AND name LIKE 'Step6-%'",
                SEED_USER_ID
        );
    }

    @Test
    void categoryCrudAssignFilterAndDeleteSetsNull() throws Exception {
        String categoryName = "Step6-심리학";
        MvcResult createResult = mockMvc.perform(post("/api/v1/categories")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\" " + categoryName + " \",\"colorHex\":\"#0ea5e9\",\"sortOrder\":10}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value(categoryName))
                .andExpect(jsonPath("$.colorHex").value("#0EA5E9"))
                .andExpect(jsonPath("$.sortOrder").value(10))
                .andReturn();

        String categoryId = objectMapper.readTree(createResult.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/categories")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + categoryName + "\",\"colorHex\":\"#111111\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CATEGORY_NAME_DUPLICATE"));

        String renamed = "Step6-인지심리";
        mockMvc.perform(patch("/api/v1/categories/{categoryId}", categoryId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + renamed + "\",\"colorHex\":\"#10b981\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value(renamed))
                .andExpect(jsonPath("$.colorHex").value("#10B981"));

        mockMvc.perform(post("/api/v1/library/entries")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mode\":\"SEED\",\"articleId\":\"1\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(put("/api/v1/articles/{articleId}/category", TEST_ARTICLE_ID)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":\"" + categoryId + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categoryId").value(categoryId));

        mockMvc.perform(get("/api/v1/articles/{articleId}", TEST_ARTICLE_ID))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.readingState.categoryId").value(categoryId));

        mockMvc.perform(get("/api/v1/library/entries")
                        .param("categoryId", categoryId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].articleId").value("1"))
                .andExpect(jsonPath("$.items[0].categoryId").value(categoryId))
                .andExpect(jsonPath("$.items[0].categoryName").value(renamed))
                .andExpect(jsonPath("$.items[0].categoryColorHex").value("#10B981"));

        mockMvc.perform(delete("/api/v1/categories/{categoryId}", categoryId))
                .andExpect(status().isNoContent());

        Long remainingCategoryId = jdbcTemplate.queryForObject(
                "SELECT category_id FROM user_article_states WHERE user_id = ? AND article_id = ?",
                Long.class,
                SEED_USER_ID, TEST_ARTICLE_ID
        );
        assertThat(remainingCategoryId).isNull();
    }

    @Test
    void readingStatusToggleLogsCompletedOnceAndClearsOnReopen() throws Exception {
        mockMvc.perform(put("/api/v1/articles/{articleId}/reading-status", TEST_ARTICLE_ID)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"readingStatus\":\"COMPLETED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.readingStatus").value("COMPLETED"))
                .andExpect(jsonPath("$.completedAt").isNotEmpty());

        mockMvc.perform(put("/api/v1/articles/{articleId}/reading-status", TEST_ARTICLE_ID)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"readingStatus\":\"COMPLETED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.readingStatus").value("COMPLETED"));

        Integer completedLogCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM learning_activity_logs WHERE user_id = ? AND target_type = 'ARTICLE' AND target_id = ? AND activity_type = 'ARTICLE_COMPLETED'",
                Integer.class,
                SEED_USER_ID, TEST_ARTICLE_ID
        );
        assertThat(completedLogCount).isEqualTo(1);

        mockMvc.perform(put("/api/v1/articles/{articleId}/reading-status", TEST_ARTICLE_ID)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"readingStatus\":\"IN_PROGRESS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.readingStatus").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.completedAt").doesNotExist());
    }

    @Test
    void highlightColorsPartialPatchAndMarkdownExportWorkEndToEnd() throws Exception {
        MvcResult detailResult = mockMvc.perform(get("/api/v1/articles/{articleId}", TEST_ARTICLE_ID))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode detail = objectMapper.readTree(detailResult.getResponse().getContentAsString());
        JsonNode firstBlock = detail.get("blocks").get(0);
        String blockId = firstBlock.get("id").asText();
        String contentText = firstBlock.get("contentText").asText();
        String selectedText = contentText.substring(0, Math.min(4, contentText.length()));
        String articleTitle = detail.get("article").get("title").asText();

        String clientKey = UUID.randomUUID().toString();
        String createBody = objectMapper.writeValueAsString(new java.util.LinkedHashMap<>() {{
            put("blockId", blockId);
            put("clientKey", clientKey);
            put("startOffset", 0);
            put("endOffset", selectedText.length());
            put("selectedText", selectedText);
            put("colorCode", "GREEN");
            put("inlineMemo", "처음 메모");
        }});

        MvcResult createResult = mockMvc.perform(post("/api/v1/articles/{articleId}/highlights", TEST_ARTICLE_ID)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.colorCode").value("GREEN"))
                .andExpect(jsonPath("$.inlineMemo").value("처음 메모"))
                .andExpect(jsonPath("$.version").value(1))
                .andReturn();

        String highlightId = objectMapper.readTree(createResult.getResponse().getContentAsString()).get("id").asText();

        Integer highlightLogCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM learning_activity_logs WHERE user_id = ? AND target_type = 'ARTICLE' AND target_id = ? AND activity_type = 'HIGHLIGHT_CREATED'",
                Integer.class,
                SEED_USER_ID, TEST_ARTICLE_ID
        );
        assertThat(highlightLogCount).isEqualTo(1);

        mockMvc.perform(patch("/api/v1/highlights/{highlightId}", highlightId)
                        .header(HttpHeaders.IF_MATCH, "\"1\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"colorCode\":\"BLUE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.colorCode").value("BLUE"))
                .andExpect(jsonPath("$.inlineMemo").value("처음 메모"))
                .andExpect(jsonPath("$.version").value(2));

        MvcResult exportResult = mockMvc.perform(get("/api/v1/articles/{articleId}/export/markdown", TEST_ARTICLE_ID))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_TYPE, org.hamcrest.Matchers.containsString("text/markdown")))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, org.hamcrest.Matchers.containsString("article-1.md")))
                .andReturn();

        String markdown = new String(exportResult.getResponse().getContentAsByteArray(), StandardCharsets.UTF_8);
        assertThat(markdown)
                .contains("# " + articleTitle)
                .contains("## 하이라이트 및 주석")
                .contains(selectedText)
                .contains("`BLUE`")
                .contains("처음 메모")
                .contains("## 관련 자료");

        mockMvc.perform(patch("/api/v1/highlights/{highlightId}", highlightId)
                        .header(HttpHeaders.IF_MATCH, "\"2\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"inlineMemo\":null}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.colorCode").value("BLUE"))
                .andExpect(jsonPath("$.inlineMemo").doesNotExist())
                .andExpect(jsonPath("$.version").value(3));
    }
}
