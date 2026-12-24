package com.insightlog.domain.urlimport.policy;

import com.insightlog.domain.article.entity.BlockType;
import com.insightlog.domain.urlimport.policy.HtmlArticleExtractor.ExtractedArticle;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * {@link HtmlArticleExtractor}의 일반 HTML·네이버 스마트에디터 본문 추출 및 Sanitization을 검증하는 단위 테스트.
 */
class HtmlArticleExtractorTest {

    private final HtmlArticleExtractor extractor = new HtmlArticleExtractor();

    @Test
    void extractsArticleBlocksAndSanitizesScripts() {
        String html = """
                <html>
                  <head>
                    <meta property="og:title" content="철학적 질문에 답하는 법" />
                    <meta name="author" content="홍길동" />
                    <meta property="article:published_time" content="2026-12-20" />
                    <script>alert('xss')</script>
                  </head>
                  <body>
                    <nav>메뉴 항목들</nav>
                    <article>
                      <h1>질문을 품고 읽기</h1>
                      <p>첫 번째 문단은 <script>evil()</script><strong>독서 습관</strong>과 질문을 다룹니다.</p>
                      <blockquote>좋은 질문은 절반의 이해에서 시작된다.</blockquote>
                    </article>
                    <footer>저작권 안내</footer>
                  </body>
                </html>
                """;

        ExtractedArticle extracted = extractor.extract(html, "https://example.com/article");
        assertThat(extracted.title()).isEqualTo("철학적 질문에 답하는 법");
        assertThat(extracted.author()).isEqualTo("홍길동");
        assertThat(extracted.publishedAt()).isEqualTo("2026-12-20");
        assertThat(extracted.blocks()).hasSize(3);
        assertThat(extracted.blocks().get(0).blockType()).isEqualTo(BlockType.HEADING);
        assertThat(extracted.blocks().get(1).blockType()).isEqualTo(BlockType.PARAGRAPH);
        assertThat(extracted.blocks().get(1).contentText()).doesNotContain("evil", "<script>", "<strong>");
        assertThat(extracted.blocks().get(2).blockType()).isEqualTo(BlockType.QUOTE);
    }

    @Test
    void extractsNaverSmartEditorContainer() {
        String html = """
                <html>
                  <head><title>네이버 블로그 테스트 글</title></head>
                  <body>
                    <div class="se-main-container">
                      <div class="se-text-paragraph"><span>스마트에디터 본문 첫 번째 문단입니다. 충분히 긴 텍스트입니다.</span></div>
                      <div class="se-text-paragraph"><span>두 번째 문단에서는 관점의 전환을 설명합니다.</span></div>
                    </div>
                  </body>
                </html>
                """;

        ExtractedArticle extracted = extractor.extract(html, "https://blog.naver.com/test/123");
        assertThat(extracted.title()).isEqualTo("네이버 블로그 테스트 글");
        assertThat(extracted.blocks()).hasSize(2);
    }

    @Test
    void rejectsEmptyOrTooShortContent() {
        assertThatThrownBy(() -> extractor.extract("<html><body><p>짧음</p></body></html>", "https://example.com"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.URL_EXTRACT_FAILED);
    }
}
