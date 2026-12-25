package com.insightlog.domain.article.service;

import com.insightlog.domain.article.dto.CreateCuratedArticleRequest;
import com.insightlog.domain.article.dto.CreateCuratedArticleRequest.BlockInput;
import com.insightlog.domain.article.dto.CreateCuratedArticleResponse;
import com.insightlog.domain.article.entity.Article;
import com.insightlog.domain.article.entity.ArticleBlock;
import com.insightlog.domain.article.entity.ArticleStatus;
import com.insightlog.domain.article.entity.BlockType;
import com.insightlog.domain.article.entity.RelatedResource;
import com.insightlog.domain.article.repository.ArticleBlockRepository;
import com.insightlog.domain.article.repository.ArticleRepository;
import com.insightlog.global.common.KstTimeConverter;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 데일리 큐레이션 아티클(Codex/Dots 자동화 파이프라인 포함)을 생성·발행하는 CQRS-lite Command 서비스.
 * 발행일+분야 중복 차단, 이미지 블록 URL 및 더미 참고 링크({@code example.*}) 검증, 예상 읽기 시간 계산,
 * 불변 블록 일괄 저장을 수행한다.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class CuratedArticleCommandService {

    private static final int CHARS_PER_READ_MINUTE = 450;
    private static final Pattern MARKDOWN_IMAGE_PATTERN = Pattern.compile("^!\\[([^\\]]*)\\]\\((https?://[^)]+)\\)$");

    private final Clock clock;
    private final ArticleRepository articleRepository;
    private final ArticleBlockRepository articleBlockRepository;

    /**
     * 새 큐레이션 아티클과 문단 블록 목록을 생성한다.
     *
     * @param request 큐레이션 아티클 생성 요청
     * @return 생성된 아티클 요약 응답
     */
    public CreateCuratedArticleResponse create(CreateCuratedArticleRequest request) {
        String title = request.title().trim();
        String subtitle = request.subtitle() == null || request.subtitle().isBlank()
                ? null
                : request.subtitle().trim();
        String categoryName = request.defaultCategoryName().trim();
        ArticleStatus status = request.status() == null ? ArticleStatus.PUBLISHED : request.status();
        LocalDate publishDate = request.publishDate();
        if (publishDate == null && status == ArticleStatus.PUBLISHED) {
            publishDate = KstTimeConverter.now(clock).toLocalDate();
        }
        if (publishDate != null && articleRepository.existsByPublishDateAndDefaultCategoryName(publishDate, categoryName)) {
            throw new BusinessException(ErrorCode.ARTICLE_PUBLISH_DATE_DUPLICATE);
        }

        List<String> takeaways = normalizeStringList(request.keyTakeaways());
        List<String> prompts = normalizeStringList(request.reflectionPrompts());
        List<RelatedResource> resources = validateRelatedResources(request.relatedResources());

        int totalChars = 0;
        List<BlockInput> normalizedBlocks = new ArrayList<>(request.blocks().size());
        for (BlockInput input : request.blocks()) {
            String text = input.contentText().trim();
            if (text.isEmpty()) {
                throw new BusinessException(ErrorCode.VALIDATION_ERROR, "본문 블록 내용은 비어 있을 수 없습니다.");
            }
            if (input.blockType() == BlockType.IMAGE) {
                validateImageBlockContent(text);
            } else {
                totalChars += text.length();
            }
            normalizedBlocks.add(new BlockInput(input.blockType(), text));
        }

        int estimatedMinutes = request.estimatedReadMinutes() != null
                ? request.estimatedReadMinutes()
                : Math.max(1, (int) Math.ceil((double) totalChars / CHARS_PER_READ_MINUTE));

        Article savedArticle = articleRepository.saveAndFlush(Article.createCurated(
                title,
                subtitle,
                categoryName,
                status,
                publishDate,
                estimatedMinutes,
                takeaways,
                prompts,
                resources
        ));

        List<ArticleBlock> blocks = new ArrayList<>(normalizedBlocks.size());
        for (int i = 0; i < normalizedBlocks.size(); i++) {
            BlockInput blockInput = normalizedBlocks.get(i);
            blocks.add(ArticleBlock.create(savedArticle, i, blockInput.blockType(), blockInput.contentText()));
        }
        articleBlockRepository.saveAllAndFlush(blocks);

        return new CreateCuratedArticleResponse(
                savedArticle.getId(),
                savedArticle.getTitle(),
                savedArticle.getDefaultCategoryName(),
                savedArticle.getStatus(),
                savedArticle.getPublishDate(),
                savedArticle.getEstimatedReadMinutes(),
                blocks.size()
        );
    }

    /**
     * 초안·예약 상태의 아티클을 즉시 발행({@link ArticleStatus#PUBLISHED})으로 전환한다.
     *
     * @param articleId 발행할 아티클 ID
     * @return 갱신된 아티클 요약 응답
     */
    public CreateCuratedArticleResponse publish(Long articleId) {
        Article article = articleRepository.findById(articleId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ARTICLE_NOT_FOUND));
        LocalDate targetDate = article.getPublishDate() != null
                ? article.getPublishDate()
                : KstTimeConverter.now(clock).toLocalDate();
        if (article.getPublishDate() == null
                && articleRepository.existsByPublishDateAndDefaultCategoryName(targetDate, article.getDefaultCategoryName())) {
            throw new BusinessException(ErrorCode.ARTICLE_PUBLISH_DATE_DUPLICATE);
        }
        article.publish(targetDate);
        Article saved = articleRepository.saveAndFlush(article);
        int blockCount = articleBlockRepository.findByArticleIdOrderByBlockOrderAsc(saved.getId()).size();
        return new CreateCuratedArticleResponse(
                saved.getId(),
                saved.getTitle(),
                saved.getDefaultCategoryName(),
                saved.getStatus(),
                saved.getPublishDate(),
                saved.getEstimatedReadMinutes(),
                blockCount
        );
    }

    private List<String> normalizeStringList(List<String> raw) {
        if (raw == null || raw.isEmpty()) {
            return List.of();
        }
        return raw.stream()
                .filter(item -> item != null && !item.isBlank())
                .map(String::trim)
                .toList();
    }

    private List<RelatedResource> validateRelatedResources(List<RelatedResource> raw) {
        if (raw == null || raw.isEmpty()) {
            return List.of();
        }
        List<RelatedResource> result = new ArrayList<>(raw.size());
        for (RelatedResource resource : raw) {
            if (resource == null || resource.type() == null || resource.title() == null || resource.title().isBlank()) {
                throw new BusinessException(ErrorCode.VALIDATION_ERROR, "참고 자료의 유형과 제목은 필수입니다.");
            }
            String url = resource.url() == null || resource.url().isBlank() ? null : resource.url().trim();
            if (url != null) {
                validateResourceUrl(url);
            }
            result.add(new RelatedResource(
                    resource.type(),
                    resource.title().trim(),
                    url,
                    resource.author() == null || resource.author().isBlank() ? null : resource.author().trim(),
                    resource.reason() == null ? "" : resource.reason().trim()
            ));
        }
        return result;
    }

    private void validateImageBlockContent(String contentText) {
        Matcher matcher = MARKDOWN_IMAGE_PATTERN.matcher(contentText);
        String url = matcher.matches() ? matcher.group(2) : contentText;
        validateResourceUrl(url);
    }

    private void validateResourceUrl(String rawUrl) {
        URI uri;
        try {
            uri = URI.create(rawUrl);
        } catch (IllegalArgumentException ex) {
            throw new BusinessException(ErrorCode.INVALID_URL, "참고 자료 URL 형식이 올바르지 않습니다.");
        }
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
        if ((!"http".equals(scheme) && !"https".equals(scheme)) || host.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_URL, "참고 자료 URL은 http 또는 https 주소여야 합니다.");
        }
        if ("example.com".equals(host) || host.endsWith(".example.com") || "example.tistory.com".equals(host)) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "예시용 더미 도메인(example.*)은 참고 자료 URL로 등록할 수 없습니다."
            );
        }
    }
}
