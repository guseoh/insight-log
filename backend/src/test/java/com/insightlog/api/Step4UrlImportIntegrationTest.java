package com.insightlog.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.insightlog.domain.urlimport.port.UrlDocumentFetcherPort;
import com.insightlog.domain.urlimport.port.UrlDocumentFetcherPort.FetchedDocument;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Step 4 URL 가져오기({@code mode: URL}), 링크 저장({@code mode: LINK}), 중복 정규화,
 * 그리고 동일 {@code entryId}를 유지하는 {@code LINK -> READER} 승격을 검증하는 통합 테스트.
 */
@SpringBootTest
@AutoConfigureMockMvc
class Step4UrlImportIntegrationTest {

    private static final long SEED_USER_ID = 1L;
    private static final String SAMPLE_HTML = """
            <html>
              <head>
                <meta property="og:title" content="테스트 외부 에세이" />
                <meta name="author" content="김작가" />
                <meta property="article:published_time" content="2026-12-22" />
              </head>
              <body>
                <article>
                  <h2>외부 글의 첫 제목</h2>
                  <p>이 문단은 외부 웹에서 추출된 충분히 긴 본문 문장입니다. 리더 화면에서 하이라이트할 수 있습니다.</p>
                </article>
              </body>
            </html>
            """;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @MockitoBean
    private UrlDocumentFetcherPort urlDocumentFetcherPort;

    @AfterEach
    void cleanup() {
        List<Long> customArticleIds = jdbcTemplate.queryForList(
                "SELECT id FROM articles WHERE source_type = 'USER_CUSTOM'", Long.class
        );
        jdbcTemplate.update(
                "DELETE FROM library_entries WHERE user_id = ? AND source_url LIKE 'https://example.org/%'",
                SEED_USER_ID
        );
        for (Long articleId : customArticleIds) {
            jdbcTemplate.update("DELETE FROM highlights WHERE article_id = ?", articleId);
            jdbcTemplate.update("DELETE FROM user_article_states WHERE article_id = ?", articleId);
            jdbcTemplate.update("DELETE FROM article_blocks WHERE article_id = ?", articleId);
            jdbcTemplate.update("DELETE FROM articles WHERE id = ?", articleId);
        }
    }

    @Test
    void importsUrlDeduplicatesByNormalizedHashAndExposesReader() throws Exception {
        when(urlDocumentFetcherPort.fetch(anyString()))
                .thenReturn(new FetchedDocument("https://example.org/essay", SAMPLE_HTML));

        MvcResult createdResult = mockMvc.perform(post("/api/v1/library/entries")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mode\":\"URL\",\"url\":\"https://example.org/essay?utm_source=twitter\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.created").value(true))
                .andExpect(jsonPath("$.entry.entryKind").value("READER"))
                .andExpect(jsonPath("$.entry.title").value("테스트 외부 에세이"))
                .andExpect(jsonPath("$.entry.sourceAuthor").value("김작가"))
                .andReturn();

        JsonNode created = objectMapper.readTree(createdResult.getResponse().getContentAsString()).get("entry");
        String entryId = created.get("entryId").asText();
        String articleId = created.get("articleId").asText();

        mockMvc.perform(get("/api/v1/articles/{id}", articleId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.article.sourceType").value("USER_CUSTOM"))
                .andExpect(jsonPath("$.blocks.length()").value(2));

        long blockId = jdbcTemplate.queryForObject(
                "SELECT id FROM article_blocks WHERE article_id = ? AND block_order = 0",
                Long.class, Long.parseLong(articleId)
        );
        jdbcTemplate.update(
                """
                INSERT INTO highlights
                    (user_id, article_id, block_id, client_key, start_offset, end_offset, selected_text, color_code, version, created_at, updated_at)
                VALUES (?, ?, ?, 'step4-dedup-key', 0, 2, '외부', 'YELLOW', 1, NOW(6), NOW(6))
                """,
                SEED_USER_ID, Long.parseLong(articleId), blockId
        );

        // utm_campaign만 다른 동일 URL -> 200 OK 중복 멱등 반환 및 실제 highlightCount 보존 검증
        mockMvc.perform(post("/api/v1/library/entries")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mode\":\"URL\",\"url\":\"https://EXAMPLE.ORG/essay/?utm_campaign=mail\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.created").value(false))
                .andExpect(jsonPath("$.entry.entryId").value(entryId))
                .andExpect(jsonPath("$.entry.highlightCount").value(1));
    }

    @Test
    void failedUrlImportCreatesNoDbRows() throws Exception {
        when(urlDocumentFetcherPort.fetch(anyString()))
                .thenThrow(new BusinessException(ErrorCode.URL_EXTRACT_FAILED));

        mockMvc.perform(post("/api/v1/library/entries")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mode\":\"URL\",\"url\":\"https://example.org/broken\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("URL_EXTRACT_FAILED"))
                .andExpect(jsonPath("$.retryable").value(true));

        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM library_entries WHERE source_url LIKE 'https://example.org/broken%'",
                Integer.class
        );
        assertThat(count).isZero();
    }

    @Test
    void savesLinkCardAndPromotesToReaderWithSameEntryId() throws Exception {
        MvcResult linkResult = mockMvc.perform(post("/api/v1/library/entries")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mode\":\"LINK\",\"url\":\"https://example.org/later\",\"title\":\"나중에 읽을 글\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.entry.entryKind").value("LINK"))
                .andExpect(jsonPath("$.entry.articleId").isEmpty())
                .andReturn();

        String entryId = objectMapper.readTree(linkResult.getResponse().getContentAsString())
                .get("entry").get("entryId").asText();

        // 승격 실패 시 기존 LINK 상태 유지
        doThrow(new BusinessException(ErrorCode.URL_FETCH_TIMEOUT))
                .when(urlDocumentFetcherPort).fetch(anyString());

        mockMvc.perform(post("/api/v1/library/entries/{id}/promote", entryId))
                .andExpect(status().isGatewayTimeout())
                .andExpect(jsonPath("$.code").value("URL_FETCH_TIMEOUT"));

        String kindAfterFail = jdbcTemplate.queryForObject(
                "SELECT entry_kind FROM library_entries WHERE id = ?", String.class, Long.parseLong(entryId)
        );
        assertThat(kindAfterFail).isEqualTo("LINK");

        // 승격 성공 시 동일 entryId 유지하며 READER로 전환
        doReturn(new FetchedDocument("https://example.org/later", SAMPLE_HTML))
                .when(urlDocumentFetcherPort).fetch(anyString());

        mockMvc.perform(post("/api/v1/library/entries/{id}/promote", entryId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.entryId").value(entryId))
                .andExpect(jsonPath("$.entryKind").value("READER"))
                .andExpect(jsonPath("$.articleId").isNotEmpty())
                .andExpect(jsonPath("$.title").value("테스트 외부 에세이"));

        // 이미 READER인 항목 재승격 -> 409 LIBRARY_ENTRY_ALREADY_READER
        mockMvc.perform(post("/api/v1/library/entries/{id}/promote", entryId))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("LIBRARY_ENTRY_ALREADY_READER"));
    }
}
