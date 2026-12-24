package com.insightlog.domain.urlimport.service;

import com.insightlog.domain.library.dto.CreateLibraryEntryResponse;
import com.insightlog.domain.library.dto.LibraryEntryItem;
import com.insightlog.domain.library.service.LibraryEntryPersistenceService;
import com.insightlog.domain.urlimport.policy.HtmlArticleExtractor;
import com.insightlog.domain.urlimport.policy.HtmlArticleExtractor.ExtractedArticle;
import com.insightlog.domain.urlimport.policy.SsrfAddressValidator;
import com.insightlog.domain.urlimport.policy.UrlNormalizer;
import com.insightlog.domain.urlimport.policy.UrlNormalizer.NormalizedUrl;
import com.insightlog.domain.urlimport.port.UrlDocumentFetcherPort;
import com.insightlog.domain.urlimport.port.UrlDocumentFetcherPort.FetchedDocument;
import com.insightlog.domain.urlimport.port.UrlImportConcurrencyLimiter;
import com.insightlog.domain.urlimport.port.UrlImportRateLimiterPort;
import com.insightlog.global.auth.CurrentUserProvider;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

/**
 * URL 가져오기, 링크 카드 저장, 링크→리더 승격 흐름을 조율하는 **비-트랜잭션** 오케스트레이터.
 * DB 커넥션 풀 고갈을 막기 위해 외부 HTTP 수집과 HTML 파싱을 트랜잭션 밖에서 수행하고,
 * 저장 시점에만 {@link LibraryEntryPersistenceService}의 단기 트랜잭션을 호출한다.
 */
@Service
@RequiredArgsConstructor
public class UrlImportOrchestrator {

    private static final int MAX_TITLE_LENGTH = 200;

    private final CurrentUserProvider currentUserProvider;
    private final Clock clock;
    private final UrlNormalizer urlNormalizer;
    private final SsrfAddressValidator ssrfAddressValidator;
    private final UrlImportRateLimiterPort rateLimiterPort;
    private final UrlImportConcurrencyLimiter concurrencyLimiter;
    private final UrlDocumentFetcherPort urlDocumentFetcherPort;
    private final HtmlArticleExtractor htmlArticleExtractor;
    private final LibraryEntryPersistenceService persistenceService;

    /**
     * 공개 URL의 본문을 수집·정제해 리더 서재 항목으로 저장한다.
     *
     * @param rawUrl 사용자가 입력한 URL
     * @return 신규 생성 여부 및 서재 항목 DTO
     */
    public CreateLibraryEntryResponse importUrl(String rawUrl) {
        Long userId = currentUserProvider.getCurrentUserId();
        NormalizedUrl normalized = urlNormalizer.normalize(rawUrl);

        Optional<LibraryEntryItem> existing = persistenceService.findExistingByUrlHash(userId, normalized.urlKeyHash());
        if (existing.isPresent()) {
            return new CreateLibraryEntryResponse(false, existing.get());
        }

        rateLimiterPort.checkAndAcquire(userId);
        FetchedDocument fetched = concurrencyLimiter.execute(() -> urlDocumentFetcherPort.fetch(normalized.normalizedUrl()));
        ExtractedArticle extracted = htmlArticleExtractor.extract(fetched.html(), fetched.finalUrl());

        LocalDateTime now = LocalDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);
        try {
            return persistenceService.saveExtractedReader(userId, normalized, extracted, now);
        } catch (DataIntegrityViolationException ex) {
            return persistenceService.findExistingByUrlHash(userId, normalized.urlKeyHash())
                    .map(item -> new CreateLibraryEntryResponse(false, item))
                    .orElseThrow(() -> ex);
        }
    }

    /**
     * 본문 추출 없이 URL을 링크 전용 카드로 저장한다.
     *
     * @param rawUrl 사용자가 입력한 URL
     * @param rawTitle 선택 제목(비어 있으면 호스트+경로 폴백)
     * @return 신규 생성 여부 및 서재 항목 DTO
     */
    public CreateLibraryEntryResponse saveLink(String rawUrl, String rawTitle) {
        Long userId = currentUserProvider.getCurrentUserId();
        NormalizedUrl normalized = urlNormalizer.normalize(rawUrl);
        ssrfAddressValidator.validateSyntaxOnly(URI.create(normalized.normalizedUrl()));

        String title = resolveLinkTitle(rawTitle, normalized.normalizedUrl());
        LocalDateTime now = LocalDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);
        try {
            return persistenceService.saveLink(userId, normalized, title, now);
        } catch (DataIntegrityViolationException ex) {
            return persistenceService.findExistingByUrlHash(userId, normalized.urlKeyHash())
                    .map(item -> new CreateLibraryEntryResponse(false, item))
                    .orElseThrow(() -> ex);
        }
    }

    /**
     * 기존 링크 카드의 본문을 다시 수집해 동일 {@code entryId}로 리더 항목에 승격한다.
     *
     * @param entryId 승격할 서재 항목 ID
     * @return 승격된 서재 항목 DTO
     */
    public LibraryEntryItem promote(Long entryId) {
        Long userId = currentUserProvider.getCurrentUserId();
        String targetUrl = persistenceService.loadLinkUrlForPromote(userId, entryId);

        rateLimiterPort.checkAndAcquire(userId);
        FetchedDocument fetched = concurrencyLimiter.execute(() -> urlDocumentFetcherPort.fetch(targetUrl));
        ExtractedArticle extracted = htmlArticleExtractor.extract(fetched.html(), fetched.finalUrl());

        LocalDateTime now = LocalDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);
        return persistenceService.promoteLinkToReader(userId, entryId, extracted, now);
    }

    private String resolveLinkTitle(String rawTitle, String normalizedUrl) {
        if (rawTitle == null || rawTitle.isBlank()) {
            return urlNormalizer.fallbackTitle(normalizedUrl);
        }
        String trimmed = rawTitle.trim();
        if (trimmed.length() > MAX_TITLE_LENGTH) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "제목은 최대 " + MAX_TITLE_LENGTH + "자까지 입력할 수 있습니다."
            );
        }
        return trimmed;
    }
}
