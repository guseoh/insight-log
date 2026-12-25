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

import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 데일리 큐레이션 아티클 생성·발행 API({@code /api/v1/admin/articles})의
 * 초안 생성→발행 전환, 발행일 중복 차단, 더미 참고 링크 거부를 검증하는 통합 테스트.
 */
@SpringBootTest
@AutoConfigureMockMvc
class CuratedArticleAdminIntegrationTest {

    private static final String TEST_PUBLISH_DATE = "2035-01-15";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @AfterEach
    void cleanup() {
        jdbcTemplate.update("DELETE FROM articles WHERE publish_date = ?", TEST_PUBLISH_DATE);
    }

    @Test
    void createDraftRejectsDummyUrlAndPublishesCleanly() throws Exception {
        Map<String, Object> badPayload = Map.of(
                "title", "더미 URL 검증 테스트",
                "defaultCategoryName", "철학",
                "status", "DRAFT",
                "publishDate", TEST_PUBLISH_DATE,
                "blocks", List.of(Map.of("blockType", "PARAGRAPH", "contentText", "본문입니다.")),
                "relatedResources", List.of(Map.of(
                        "type", "PERSONAL_BLOG",
                        "title", "존재하지 않는 예시",
                        "url", "https://example.tistory.com/broken",
                        "reason", "테스트"
                ))
        );

        mockMvc.perform(post("/api/v1/admin/articles")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badPayload)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        Map<String, Object> validPayload = Map.of(
                "title", "Codex/Dots 자동 생성 데일리 교양 글",
                "subtitle", "복잡계와 창발적 질서",
                "defaultCategoryName", "과학",
                "status", "DRAFT",
                "publishDate", TEST_PUBLISH_DATE,
                "blocks", List.of(
                        Map.of("blockType", "HEADING", "contentText", "부분의 합을 넘어서는 전체"),
                        Map.of("blockType", "PARAGRAPH", "contentText", "단순한 규칙을 따르는 개체들이 모여 예측하기 어려운 거시적 패턴을 만들어낸다."),
                        Map.of("blockType", "IMAGE", "contentText", "![창발 패턴 예시](https://upload.wikimedia.org/wikipedia/commons/thumb/e/e5/Gospers_glider_gun.gif/320px-Gospers_glider_gun.gif)"),
                        Map.of("blockType", "QUOTE", "contentText", "많아지면 달라진다(More is different).")
                ),
                "keyTakeaways", List.of("창발은 개별 요소의 속성만으로 환원되지 않는 시스템 수준의 성질이다."),
                "reflectionPrompts", List.of("일상이나 조직에서 단순한 규칙이 뜻밖의 질서를 만든 사례가 있나요?"),
                "relatedResources", List.of(Map.of(
                        "type", "EXPERT_ARTICLE",
                        "title", "More Is Different (P. W. Anderson, 1972)",
                        "url", "https://www.science.org/doi/10.1126/science.177.4047.393",
                        "author", "Philip W. Anderson",
                        "reason", "환원주의의 한계와 창발 개념을 정립한 고전 논문"
                ))
        );

        MvcResult createResult = mockMvc.perform(post("/api/v1/admin/articles")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validPayload)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andExpect(jsonPath("$.blockCount").value(4))
                .andReturn();

        String articleId = objectMapper.readTree(createResult.getResponse().getContentAsString()).get("id").asText();

        // DRAFT 상태에서는 리더 조회 불가(404)
        mockMvc.perform(get("/api/v1/articles/{articleId}", articleId))
                .andExpect(status().isNotFound());

        // 동일 publishDate + 동일 분야 중복 등록 차단(409)
        mockMvc.perform(post("/api/v1/admin/articles")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validPayload)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ARTICLE_PUBLISH_DATE_DUPLICATE"));

        // 동일 publishDate라도 분야가 다르면 독립 등록 허용(201, 하루 두 편 발행)
        Map<String, Object> secondCategorySameDay = Map.of(
                "title", "같은 날 두 번째 교양 칼럼",
                "defaultCategoryName", "철학",
                "status", "PUBLISHED",
                "publishDate", TEST_PUBLISH_DATE,
                "blocks", List.of(Map.of("blockType", "PARAGRAPH", "contentText", "철학 분야의 독립 아티클입니다."))
        );
        mockMvc.perform(post("/api/v1/admin/articles")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(secondCategorySameDay)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.defaultCategoryName").value("철학"))
                .andExpect(jsonPath("$.status").value("PUBLISHED"));

        // DRAFT -> PUBLISHED 전환 후 리더 정상 조회 (IMAGE 블록 포함)
        mockMvc.perform(patch("/api/v1/admin/articles/{articleId}/publish", articleId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"));

        mockMvc.perform(get("/api/v1/articles/{articleId}", articleId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.article.title").value("Codex/Dots 자동 생성 데일리 교양 글"))
                .andExpect(jsonPath("$.blocks.length()").value(4))
                .andExpect(jsonPath("$.blocks[2].blockType").value("IMAGE"));
    }
}
