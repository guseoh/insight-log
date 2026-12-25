package com.insightlog.domain.article.service;

import com.insightlog.domain.article.entity.RelatedResource;
import com.insightlog.domain.article.port.ArticleContentCachePort;
import com.insightlog.domain.article.port.ArticleContentCachePort.ArticleBlockSnapshot;
import com.insightlog.domain.article.port.ArticleContentCachePort.ArticleContentSnapshot;
import com.insightlog.domain.article.port.ArticleContentCachePort.ArticleSnapshot;
import com.insightlog.domain.highlight.entity.Highlight;
import com.insightlog.domain.highlight.repository.HighlightRepository;
import com.insightlog.domain.library.entity.LibraryEntry;
import com.insightlog.domain.library.repository.LibraryEntryRepository;
import com.insightlog.global.auth.CurrentUserProvider;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * 아티클의 메타데이터·핵심 요약·생각 질문·원문 순서 하이라이트/주석·관련 자료를
 * 순수 읽기 전용으로 Markdown 문서 문자열로 조합하는 서비스.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ArticleMarkdownExportService {

    private final CurrentUserProvider currentUserProvider;
    private final ArticleContentCachePort articleContentCachePort;
    private final LibraryEntryRepository libraryEntryRepository;
    private final HighlightRepository highlightRepository;

    /**
     * 발행된 아티클을 Markdown 문자열로 직렬화한다.
     *
     * @param articleId 내보낼 아티클 ID
     * @return UTF-8 Markdown 본문
     */
    public String exportMarkdown(Long articleId) {
        Long userId = currentUserProvider.getCurrentUserId();

        ArticleContentSnapshot content = articleContentCachePort.findPublishedArticleContent(articleId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ARTICLE_NOT_FOUND));
        ArticleSnapshot article = content.article();
        Optional<LibraryEntry> entryOpt = libraryEntryRepository.findByUserIdAndArticleId(userId, articleId);

        Map<Long, Integer> blockOrderById = content.blocks().stream()
                .collect(Collectors.toMap(ArticleBlockSnapshot::id, ArticleBlockSnapshot::blockOrder));

        List<Highlight> highlights = highlightRepository.findByUserIdAndArticleId(userId, articleId).stream()
                .sorted(Comparator
                        .comparingInt((Highlight h) -> blockOrderById.getOrDefault(h.getBlockId(), Integer.MAX_VALUE))
                        .thenComparingInt(Highlight::getStartOffset))
                .toList();

        StringBuilder sb = new StringBuilder();
        sb.append("# ").append(article.title()).append("\n\n");
        if (article.subtitle() != null && !article.subtitle().isBlank()) {
            sb.append("> ").append(article.subtitle()).append("\n\n");
        }

        sb.append("- **카테고리:** ").append(article.defaultCategoryName()).append("\n");
        sb.append("- **예상 읽기 시간:** 약 ").append(article.estimatedReadMinutes()).append("분\n");
        if (article.publishDate() != null) {
            sb.append("- **발행일:** ").append(article.publishDate()).append("\n");
        }
        entryOpt.ifPresent(entry -> {
            if (entry.getSourceUrl() != null && !entry.getSourceUrl().isBlank()) {
                sb.append("- **원문 URL:** ").append(entry.getSourceUrl()).append("\n");
            }
            if (entry.getSourceAuthor() != null && !entry.getSourceAuthor().isBlank()) {
                sb.append("- **작성자:** ").append(entry.getSourceAuthor()).append("\n");
            }
        });
        sb.append("\n");

        if (!article.keyTakeaways().isEmpty()) {
            sb.append("## 핵심 요약\n\n");
            for (String takeaway : article.keyTakeaways()) {
                sb.append("- ").append(takeaway).append("\n");
            }
            sb.append("\n");
        }

        if (!article.reflectionPrompts().isEmpty()) {
            sb.append("## 생각 질문\n\n");
            for (String prompt : article.reflectionPrompts()) {
                sb.append("- ").append(prompt).append("\n");
            }
            sb.append("\n");
        }

        sb.append("## 하이라이트 및 주석\n\n");
        if (highlights.isEmpty()) {
            sb.append("_아직 저장된 하이라이트가 없습니다._\n\n");
        } else {
            for (Highlight highlight : highlights) {
                sb.append("> ").append(highlight.getSelectedText().replace("\n", "\n> ")).append("\n");
                sb.append("> — `").append(highlight.getColorCode().name()).append("`\n");
                if (highlight.getInlineMemo() != null && !highlight.getInlineMemo().isBlank()) {
                    sb.append("\n").append(highlight.getInlineMemo()).append("\n");
                }
                sb.append("\n---\n\n");
            }
        }

        if (!article.relatedResources().isEmpty()) {
            sb.append("## 관련 자료\n\n");
            for (RelatedResource resource : article.relatedResources()) {
                sb.append("- **").append(resource.title()).append("**");
                if (resource.author() != null && !resource.author().isBlank()) {
                    sb.append(" (").append(resource.author()).append(")");
                }
                if (resource.url() != null && !resource.url().isBlank()) {
                    sb.append(" — ").append(resource.url());
                }
                sb.append("\n");
                if (resource.reason() != null && !resource.reason().isBlank()) {
                    sb.append("  - ").append(resource.reason()).append("\n");
                }
            }
            sb.append("\n");
        }

        return sb.toString();
    }
}
