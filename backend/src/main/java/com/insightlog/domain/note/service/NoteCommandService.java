package com.insightlog.domain.note.service;

import com.insightlog.domain.activity.entity.ActivityTargetType;
import com.insightlog.domain.activity.entity.ActivityType;
import com.insightlog.domain.activity.port.LearningActivityRecorderPort;
import com.insightlog.domain.article.entity.Article;
import com.insightlog.domain.article.entity.UserArticleState;
import com.insightlog.domain.article.repository.ArticleRepository;
import com.insightlog.domain.article.repository.UserArticleStateRepository;
import com.insightlog.domain.category.repository.CategoryRepository;
import com.insightlog.domain.highlight.port.ArticleHighlightLockPort;
import com.insightlog.domain.library.port.LibraryActivitySyncPort;
import com.insightlog.domain.note.dto.CreateDirectMemoRequest;
import com.insightlog.domain.note.dto.NoteItem;
import com.insightlog.domain.note.dto.UpdateNoteRequest;
import com.insightlog.domain.note.dto.UpsertArticleSummaryRequest;
import com.insightlog.domain.note.entity.Note;
import com.insightlog.domain.note.entity.NoteType;
import com.insightlog.domain.note.repository.NoteRepository;
import com.insightlog.global.auth.CurrentUserProvider;
import com.insightlog.global.common.KstTimeConverter;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import com.insightlog.global.http.IfMatchVersionParser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * 독립 직접 메모 CRUD와 아티클 요약 노트 Upsert·삭제를 전담하는 CQRS-lite Command 서비스.
 * 노트 저장 시 대응하는 학습 활동 로그를 {@link LearningActivityRecorderPort}로 기록한다.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class NoteCommandService {

    private static final int MAX_TITLE_LENGTH = 200;

    private final CurrentUserProvider currentUserProvider;
    private final Clock clock;
    private final NoteRepository noteRepository;
    private final NoteQueryService noteQueryService;
    private final CategoryRepository categoryRepository;
    private final ArticleRepository articleRepository;
    private final UserArticleStateRepository userArticleStateRepository;
    private final ArticleHighlightLockPort articleHighlightLockPort;
    private final LibraryActivitySyncPort libraryActivitySyncPort;
    private final LearningActivityRecorderPort learningActivityRecorderPort;
    private final IfMatchVersionParser ifMatchVersionParser;

    /**
     * 독립 직접 메모({@link NoteType#DIRECT_MEMO})를 생성하고 {@code DIRECT_MEMO_SAVED} 로그를 기록한다.
     */
    public NoteItem createDirectMemo(CreateDirectMemoRequest request) {
        Long userId = currentUserProvider.getCurrentUserId();
        LocalDateTime now = KstTimeConverter.now(clock);

        String title = normalizeTitle(request.title());
        String contentMd = normalizeContent(request.contentMd());
        if (request.categoryId() != null) {
            validateCategoryOwnership(userId, request.categoryId());
        }
        LocalDate recordedDate = request.recordedDate() == null ? now.toLocalDate() : request.recordedDate();

        Note saved = noteRepository.saveAndFlush(
                Note.createDirectMemo(userId, request.categoryId(), title, contentMd, recordedDate)
        );

        learningActivityRecorderPort.record(
                userId,
                now.toLocalDate(),
                ActivityType.DIRECT_MEMO_SAVED,
                ActivityTargetType.DIRECT_MEMO,
                saved.getId(),
                saved.getCategoryId()
        );

        return noteQueryService.toNoteItems(userId, List.of(saved)).get(0);
    }

    /**
     * 필수 {@code If-Match} 버전을 검증한 뒤 기존 노트의 전달된 필드만 부분 수정한다.
     * {@code categoryId} 키가 생략되면 기존 값을 유지하고, {@code null}로 명시되면 연결만 해제한다.
     */
    public NoteItem updateNote(Long noteId, String ifMatchHeader, UpdateNoteRequest request) {
        long expectedVersion = ifMatchVersionParser.parseRequired(ifMatchHeader);
        Long userId = currentUserProvider.getCurrentUserId();
        LocalDateTime now = KstTimeConverter.now(clock);

        Note note = noteRepository.findByIdAndUserId(noteId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOTE_NOT_FOUND));

        if (!Objects.equals(note.getVersion(), expectedVersion)) {
            throw new BusinessException(
                    ErrorCode.NOTE_VERSION_CONFLICT,
                    Map.of("currentVersion", note.getVersion())
            );
        }

        if (request.getTitle() != null) {
            note.updateTitle(normalizeTitle(request.getTitle()));
        }
        if (request.getContentMd() != null) {
            note.updateContentMd(normalizeContent(request.getContentMd()));
        }
        if (request.isCategoryIdPresent()) {
            if (request.getCategoryId() != null) {
                validateCategoryOwnership(userId, request.getCategoryId());
            }
            note.updateCategoryId(request.getCategoryId());
        }
        if (request.getRecordedDate() != null) {
            note.updateRecordedDate(request.getRecordedDate());
        }

        Note flushed = noteRepository.saveAndFlush(note);

        if (flushed.getNoteType() == NoteType.ARTICLE_SUMMARY && flushed.getArticleId() != null) {
            libraryActivitySyncPort.touchIfExists(userId, flushed.getArticleId(), now);
            learningActivityRecorderPort.record(
                    userId,
                    now.toLocalDate(),
                    ActivityType.ARTICLE_SUMMARY_SAVED,
                    ActivityTargetType.ARTICLE,
                    flushed.getArticleId(),
                    flushed.getCategoryId()
            );
        } else {
            learningActivityRecorderPort.record(
                    userId,
                    now.toLocalDate(),
                    ActivityType.DIRECT_MEMO_SAVED,
                    ActivityTargetType.DIRECT_MEMO,
                    flushed.getId(),
                    flushed.getCategoryId()
            );
        }

        return noteQueryService.toNoteItems(userId, List.of(flushed)).get(0);
    }

    /**
     * 소유권과 선택적 {@code If-Match} 버전을 검증한 뒤 노트를 삭제한다.
     */
    public void deleteNote(Long noteId, String ifMatchHeader) {
        Optional<Long> expectedVersionOpt = ifMatchVersionParser.parseOptional(ifMatchHeader);
        Long userId = currentUserProvider.getCurrentUserId();
        Note note = noteRepository.findByIdAndUserId(noteId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOTE_NOT_FOUND));
        if (expectedVersionOpt.isPresent() && !Objects.equals(note.getVersion(), expectedVersionOpt.get())) {
            throw new BusinessException(
                    ErrorCode.NOTE_VERSION_CONFLICT,
                    Map.of("currentVersion", note.getVersion())
            );
        }
        noteRepository.delete(note);
        noteRepository.flush();
    }

    /**
     * 발행된 아티클의 요약 노트({@link NoteType#ARTICLE_SUMMARY})를 생성하거나 갱신한다.
     * {@code user_article_states} 행 잠금과 {@code READ_COMMITTED}로 최초 생성 경합을 직렬화하며,
     * 선택적 {@code If-Match} 헤더가 전달되면 기존 요약 노트의 버전을 검증한다.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public NoteItem upsertArticleSummary(Long articleId, String ifMatchHeader, UpsertArticleSummaryRequest request) {
        Optional<Long> expectedVersionOpt = ifMatchVersionParser.parseOptional(ifMatchHeader);
        Long userId = currentUserProvider.getCurrentUserId();
        LocalDateTime now = KstTimeConverter.now(clock);

        Article article = articleRepository.findById(articleId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ARTICLE_NOT_FOUND));
        if (!article.isPublished()) {
            throw new BusinessException(ErrorCode.ARTICLE_NOT_FOUND);
        }

        String contentMd = normalizeContent(request.contentMd());
        String rawTitle = request.title() == null || request.title().trim().isEmpty()
                ? article.getTitle()
                : request.title();
        String title = normalizeTitle(rawTitle);

        articleHighlightLockPort.acquireLock(userId, articleId, now);
        Long categoryId = userArticleStateRepository.findByUserIdAndArticleId(userId, articleId)
                .map(UserArticleState::getCategoryId)
                .orElse(null);

        Optional<Note> existingOpt = noteRepository.findByUserIdAndArticleId(userId, articleId);
        Note saved;
        if (existingOpt.isPresent()) {
            Note existing = existingOpt.get();
            if (expectedVersionOpt.isPresent() && !Objects.equals(existing.getVersion(), expectedVersionOpt.get())) {
                throw new BusinessException(
                        ErrorCode.NOTE_VERSION_CONFLICT,
                        Map.of("currentVersion", existing.getVersion())
                );
            }
            existing.updateTitle(title);
            existing.updateContentMd(contentMd);
            existing.updateCategoryId(categoryId);
            existing.updateRecordedDate(now.toLocalDate());
            saved = noteRepository.saveAndFlush(existing);
        } else {
            saved = noteRepository.saveAndFlush(
                    Note.createArticleSummary(userId, articleId, categoryId, title, contentMd, now.toLocalDate())
            );
        }

        libraryActivitySyncPort.ensureSeedEntryAndTouch(userId, articleId, article.getTitle(), now);
        learningActivityRecorderPort.record(
                userId,
                now.toLocalDate(),
                ActivityType.ARTICLE_SUMMARY_SAVED,
                ActivityTargetType.ARTICLE,
                articleId,
                categoryId
        );

        return noteQueryService.toNoteItems(userId, List.of(saved)).get(0);
    }

    /**
     * 아티클에 연결된 요약 노트를 삭제한다.
     */
    public void deleteArticleSummary(Long articleId) {
        Long userId = currentUserProvider.getCurrentUserId();
        Note note = noteRepository.findByUserIdAndArticleId(userId, articleId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOTE_NOT_FOUND));
        noteRepository.delete(note);
        noteRepository.flush();
    }

    private void validateCategoryOwnership(Long userId, Long categoryId) {
        categoryRepository.findByIdAndUserId(categoryId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.CATEGORY_NOT_FOUND));
    }

    private String normalizeTitle(String rawTitle) {
        String trimmed = rawTitle == null ? "" : rawTitle.trim();
        if (trimmed.isEmpty() || trimmed.length() > MAX_TITLE_LENGTH) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "제목은 1자 이상 " + MAX_TITLE_LENGTH + "자 이하이어야 합니다."
            );
        }
        return trimmed;
    }

    private String normalizeContent(String rawContent) {
        String trimmed = rawContent == null ? "" : rawContent.trim();
        if (trimmed.isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "본문은 비어 있을 수 없습니다.");
        }
        return trimmed;
    }
}
