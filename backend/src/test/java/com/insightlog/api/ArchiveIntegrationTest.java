package com.insightlog.api;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** 시드 사용자의 진행률과 재방문 인용 데이터 계약을 검증한다. */
@SpringBootTest
@AutoConfigureMockMvc
class ArchiveIntegrationTest {
    @Autowired
    private MockMvc mvc;

    @Test
    void progressUsesBlockPosition() throws Exception {
        mvc.perform(get("/api/v1/archive/progress"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].articleId").isString())
                .andExpect(jsonPath("$[0].percent", greaterThan(0)))
                .andExpect(jsonPath("$[0].percent", lessThanOrEqualTo(100)));
    }

    @Test
    void passagesCarryJumpTargets() throws Exception {
        for (boolean revisit : new boolean[]{true, false}) {
            mvc.perform(get("/api/v1/archive/passages").param("revisit", String.valueOf(revisit)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[0].highlightId").isString())
                    .andExpect(jsonPath("$[0].articleId").isString())
                    .andExpect(jsonPath("$[0].selectedText").isNotEmpty());
        }
    }
}
