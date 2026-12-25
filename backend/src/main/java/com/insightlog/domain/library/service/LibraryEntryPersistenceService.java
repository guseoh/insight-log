package com.insightlog.domain.library.service;

import com.insightlog.domain.article.entity.Article;
import com.insightlog.domain.article.entity.ArticleBlock;
import com.insightlog.domain.article.entity.UserArticleState;
import com.insightlog.domain.article.repository.ArticleBlockRepository;
import com.insightlog.domain.article.repository.ArticleRepository;
import com.insightlog.domain.article.repository.UserArticleStateRepository;
import com.insightlog.domain.highlight.repository.HighlightRepository;
import com.insightlog.domain.library.dto.CreateLibraryEntryResponse;
import com.insightlog.domain.library.dto.LibraryEntryItem;
import com.insightlog.domain.library.entity.EntryKind;
import com.insightlog.domain.library.entity.LibraryEntry;
import com.insightlog.domain.library.repository.LibraryEntryRepository;
import com.insightlog.domain.urlimport.policy.HtmlArticleExtractor.ExtractedArticle;
import com.insightlog.domain.urlimport.policy.HtmlArticleExtractor.ExtractedBlock;
import com.insightlog.domain.urlimport.policy.UrlNormalizer.NormalizedUrl;
import com.insightlog.global.common.KstTimeConverter;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * URL 가져오기·링크 저장·링크 승격의 **단기 DB 트랜잭션**만 전담하는 영속화 서비스.
 * 외부 HTTP 수집은 {@link com.insightlog.domain.urlimport.service.UrlImportOrchestrator}가 트랜잭션 밖에서 수행한다.
 */
@Service
@RequiredArgsConstructor
public class LibraryEntryPersistenceService {

    private final LibraryEntryRepository libraryEntryRepository;
    private final ArticleRepository articleRepository;
    private final ArticleBlockRepository articleBlockRepository;
    private final UserArticleStateRepository userArticleStateRepository;
    private final HighlightRepository highlightRepository;

    /**
     * 동일 사용자·URL 해시로 이미 등록된 서재 항목을 조회한다.
     *
     * @param userId 사용자 ID
     * @param urlKeyHash 정규화 URL의 SHA-256 해시
     * @return 기존 항목 DTO Optional
     */
    @Transactional(readOnly = true)
    public Optional<LibraryEntryItem> findExistingByUrlHash(Long userId, String urlKeyHash) {
        return libraryEntryRepository.findByUserIdAndUrlKeyHash(userId, urlKeyHash)
                .map(this::toItem);
    }

    /**
     * 본문 추출이 완료된 URL을 아티클·불변 블록·리더 서재 항목으로 저장한다.
     *
     * @param userId 사용자 ID
     * @param normalized 정규화 URL 결과
     * @param extracted 추출·정제된 아티클 데이터
     * @param now 현재 시각(KST 기준)
     * @return 신규 생성 여부 및 서재 항목 DTO
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CreateLibraryEntryResponse saveExtractedReader(
            Long userId,
            NormalizedUrl normalized,
            ExtractedArticle extracted,
            LocalDateTime now
    ) {
        Optional<LibraryEntry> existing = libraryEntryRepository.findByUserIdAndUrlKeyHash(userId, normalized.urlKeyHash());
        if (existing.isPresent()) {
            return new CreateLibraryEntryResponse(false, toItem(existing.get()));
        }

        Article article = persistArticleAndBlocks(extracted);
        LibraryEntry entry = libraryEntryRepository.saveAndFlush(LibraryEntry.createReaderFromUrl(
                userId,
                article.getId(),
                normalized.originalUrl(),
                normalized.normalizedUrl(),
                normalized.urlKeyHash(),
                extracted.title(),
                extracted.author(),
                extracted.publishedAt(),
                now
        ));
        return new CreateLibraryEntryResponse(true, toItem(entry));
    }

    /**
     * 본문 없이 링크 카드({@link EntryKind#LINK}) 서재 항목을 저장하거나 중복 항목을 반환한다.
     *
     * @param userId 사용자 ID
     * @param normalized 정규화 URL 결과
     * @param title 카드 표시 제목
     * @param now 현재 시각(KST 기준)
     * @return 신규 생성 여부 및 서재 항목 DTO
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CreateLibraryEntryResponse saveLink(
            Long userId,
            NormalizedUrl normalized,
            String title,
            LocalDateTime now
    ) {
        Optional<LibraryEntry> existing = libraryEntryRepository.findByUserIdAndUrlKeyHash(userId, normalized.urlKeyHash());
        if (existing.isPresent()) {
            return new CreateLibraryEntryResponse(false, toItem(existing.get()));
        }
        LibraryEntry entry = libraryEntryRepository.saveAndFlush(LibraryEntry.createLink(
                userId,
                normalized.originalUrl(),
                normalized.normalizedUrl(),
                normalized.urlKeyHash(),
                title,
                now
        ));
        return new CreateLibraryEntryResponse(true, toItem(entry));
    }

    /**
     * 승격 대상 {@link EntryKind#LINK} 서재 항목의 원본 URL을 검증·조회한다.
     *
     * @param userId 사용자 ID
     * @param entryId 서재 항목 ID
     * @return 재추출 대상 URL
     */
    @Transactional(readOnly = true)
    public String loadLinkUrlForPromote(Long userId, Long entryId) {
        LibraryEntry entry = libraryEntryRepository.findByIdAndUserId(entryId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.LIBRARY_ENTRY_NOT_FOUND));
        if (entry.getEntryKind() == EntryKind.READER) {
            throw new BusinessException(ErrorCode.LIBRARY_ENTRY_ALREADY_READER);
        }
        if (entry.getSourceUrl() == null || entry.getSourceUrl().isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_URL, "원본 URL이 없는 항목입니다.");
        }
        return entry.getNormalizedUrl() != null ? entry.getNormalizedUrl() : entry.getSourceUrl();
    }

    /**
     * 동일 {@code entryId}를 유지한 채 기존 링크 카드를 리더 항목으로 승격한다.
     *
     * @param userId 사용자 ID
     * @param entryId 승격할 서재 항목 ID
     * @param extracted 추출·정제된 아티클 데이터
     * @param now 현재 시각(KST 기준)
     * @return 승격된 서재 항목 DTO
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public LibraryEntryItem promoteLinkToReader(
            Long userId,
            Long entryId,
            ExtractedArticle extracted,
            LocalDateTime now
    ) {
        LibraryEntry entry = libraryEntryRepository.findByIdAndUserIdForUpdate(entryId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.LIBRARY_ENTRY_NOT_FOUND));
        if (entry.getEntryKind() == EntryKind.READER) {
            throw new BusinessException(ErrorCode.LIBRARY_ENTRY_ALREADY_READER);
        }

        Article article = persistArticleAndBlocks(extracted);
        entry.promoteToReader(
                article.getId(),
                extracted.title(),
                extracted.author(),
                extracted.publishedAt(),
                now
        );
        libraryEntryRepository.flush();
        return toItem(entry);
    }

    private Article persistArticleAndBlocks(ExtractedArticle extracted) {
        Article article = articleRepository.saveAndFlush(
                Article.createUserCustom(extracted.title(), extracted.estimatedReadMinutes())
        );
        List<ArticleBlock> blocks = new ArrayList<>(extracted.blocks().size());
        for (int i = 0; i < extracted.blocks().size(); i++) {
            ExtractedBlock block = extracted.blocks().get(i);
            blocks.add(ArticleBlock.create(article, i, block.blockType(), block.contentText()));
        }
        articleBlockRepository.saveAllAndFlush(blocks);
        return article;
    }

    private LibraryEntryItem toItem(LibraryEntry entry) {
        Long articleId = entry.getArticleId();
        String categoryName = articleId == null
                ? null
                : articleRepository.findById(articleId)
                .map(Article::getDefaultCategoryName)
                .orElse(null);
        long highlightCount = articleId == null
                ? 0L
                : highlightRepository.countByUserIdAndArticleId(entry.getUserId(), articleId);
        Long lastBlockId = articleId == null
                ? null
                : userArticleStateRepository.findByUserIdAndArticleId(entry.getUserId(), articleId)
                .map(UserArticleState::getLastBlockId)
                .orElse(null);
        return new LibraryEntryItem(
                entry.getId(),
                entry.getEntryKind(),
                articleId,
                entry.getTitle(),
                categoryName,
                entry.getSourceUrl(),
                entry.getSourceAuthor(),
                entry.getSourcePublishedAt(),
                KstTimeConverter.toOffsetDateTime(entry.getLastActivityAt()),
                highlightCount,
                lastBlockId
        );
    }
}
