package com.insightlog.api;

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

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Step 7 통합 노트({@code DIRECT_MEMO}/{@code ARTICLE_SUMMARY}) CRUD, Upsert 멱등성,
 * 부분 PATCH 카테고리 보존/해제, 월간 학습 캘린더 집계를 검증하는 통합 테스트.
 */
@SpringBootTest
@AutoConfigureMockMvc
class Step7NotesCalendarIntegrationTest {

    private static final long SEED_USER_ID = 1L;
    private static final long SEED_NOTE_ID = 1L;
    private static final long SEED_LOG_ID = 1L;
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
                "DELETE FROM learning_activity_logs WHERE user_id = ? AND id <> ?",
                SEED_USER_ID, SEED_LOG_ID
        );
        jdbcTemplate.update(
                "DELETE FROM notes WHERE user_id = ? AND id <> ?",
                SEED_USER_ID, SEED_NOTE_ID
        );
        jdbcTemplate.update(
                "DELETE FROM library_entries WHERE user_id = ? AND article_id = ?",
                SEED_USER_ID, TEST_ARTICLE_ID
        );
        jdbcTemplate.update(
                "DELETE FROM user_article_states WHERE user_id = ? AND article_id = ?",
                SEED_USER_ID, TEST_ARTICLE_ID
        );
    }

    @Test
    void directMemoCrudPartialPatchAndCalendarAggregationWork() throws Exception {
        String todayMonth = YearMonth.now(ZoneId.of("Asia/Seoul")).toString();
        String todayDate = LocalDate.now(ZoneId.of("Asia/Seoul")).toString();

        Map<String, Object> createPayload = new LinkedHashMap<>();
        createPayload.put("title", "Step7 직접 메모");
        createPayload.put("contentMd", "## 테스트\n본문입니다.");
        createPayload.put("categoryId", "2");
        createPayload.put("recordedDate", todayDate);

        MvcResult createResult = mockMvc.perform(post("/api/v1/notes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createPayload)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.noteType").value("DIRECT_MEMO"))
                .andExpect(jsonPath("$.categoryId").value("2"))
                .andExpect(jsonPath("$.categoryName").value("인문학"))
                .andReturn();

        String noteId = objectMapper.readTree(createResult.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(get("/api/v1/notes")
                        .param("type", "DIRECT_MEMO")
                        .param("categoryId", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(noteId));

        mockMvc.perform(patch("/api/v1/notes/{noteId}", noteId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Step7 수정 제목\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Step7 수정 제목"))
                .andExpect(jsonPath("$.categoryId").value("2"));

        mockMvc.perform(patch("/api/v1/notes/{noteId}", noteId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":null}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categoryId").doesNotExist());

        mockMvc.perform(get("/api/v1/calendar").param("month", todayMonth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.month").value(todayMonth))
                .andExpect(jsonPath("$.activeDays").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.totalActivities").value(org.hamcrest.Matchers.greaterThanOrEqualTo(3)));

        mockMvc.perform(get("/api/v1/calendar").param("month", "2026-13"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        mockMvc.perform(delete("/api/v1/notes/{noteId}", noteId))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/notes/{noteId}", noteId))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOTE_NOT_FOUND"));
    }

    @Test
    void articleSummaryUpsertIsSingleRowAndLogsActivity() throws Exception {
        mockMvc.perform(get("/api/v1/articles/{articleId}/summary", TEST_ARTICLE_ID))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.note").doesNotExist());

        mockMvc.perform(put("/api/v1/articles/{articleId}/summary", TEST_ARTICLE_ID)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"contentMd\":\"첫 번째 요약\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.noteType").value("ARTICLE_SUMMARY"))
                .andExpect(jsonPath("$.articleId").value("1"))
                .andExpect(jsonPath("$.contentMd").value("첫 번째 요약"));

        mockMvc.perform(put("/api/v1/articles/{articleId}/summary", TEST_ARTICLE_ID)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"내 요약 제목\",\"contentMd\":\"갱신된 요약\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("내 요약 제목"))
                .andExpect(jsonPath("$.contentMd").value("갱신된 요약"));

        Integer noteCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM notes WHERE user_id = ? AND article_id = ?",
                Integer.class,
                SEED_USER_ID, TEST_ARTICLE_ID
        );
        assertThat(noteCount).isEqualTo(1);

        Integer summaryLogCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM learning_activity_logs WHERE user_id = ? AND target_type = 'ARTICLE' AND target_id = ? AND activity_type = 'ARTICLE_SUMMARY_SAVED'",
                Integer.class,
                SEED_USER_ID, TEST_ARTICLE_ID
        );
        assertThat(summaryLogCount).isEqualTo(2);

        mockMvc.perform(delete("/api/v1/articles/{articleId}/summary", TEST_ARTICLE_ID))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/articles/{articleId}/summary", TEST_ARTICLE_ID))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.note").doesNotExist());
    }
}
