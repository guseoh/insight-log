package com.insightlog.domain.note.service;

import com.insightlog.domain.article.entity.Article;
import com.insightlog.domain.article.repository.ArticleRepository;
import com.insightlog.domain.category.entity.Category;
import com.insightlog.domain.category.repository.CategoryRepository;
import com.insightlog.domain.note.dto.ArticleSummaryNoteResponse;
import com.insightlog.domain.note.dto.NoteItem;
import com.insightlog.domain.note.entity.Note;
import com.insightlog.domain.note.entity.NoteType;
import com.insightlog.domain.note.repository.NoteRepository;
import com.insightlog.global.auth.CurrentUserProvider;
import com.insightlog.global.common.KstTimeConverter;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 통합 노트 조회를 전담하는 CQRS-lite 읽기 전용 서비스.
 * 카테고리 메타데이터와 아티클 제목을 배치 조회해 N+1 쿼리를 제거한다.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NoteQueryService {

    private final CurrentUserProvider currentUserProvider;
    private final NoteRepository noteRepository;
    private final CategoryRepository categoryRepository;
    private final ArticleRepository articleRepository;

    /**
     * 유형 및 카테고리 필터를 적용해 사용자의 노트 목록을 최근 수정순으로 조회한다.
     */
    public List<NoteItem> list(NoteType type, Long categoryId) {
        Long userId = currentUserProvider.getCurrentUserId();
        List<Note> notes;
        if (type != null && categoryId != null) {
            notes = noteRepository.findAllByUserIdAndNoteTypeAndCategoryIdOrderByUpdatedAtDescIdDesc(
                    userId, type, categoryId);
        } else if (type != null) {
            notes = noteRepository.findAllByUserIdAndNoteTypeOrderByUpdatedAtDescIdDesc(userId, type);
        } else if (categoryId != null) {
            notes = noteRepository.findAllByUserIdAndCategoryIdOrderByUpdatedAtDescIdDesc(userId, categoryId);
        } else {
            notes = noteRepository.findAllByUserIdOrderByUpdatedAtDescIdDesc(userId);
        }
        return toNoteItems(userId, notes);
    }

    /**
     * 단건 노트를 소유권 검증 후 조회한다.
     */
    public NoteItem getById(Long noteId) {
        Long userId = currentUserProvider.getCurrentUserId();
        Note note = noteRepository.findByIdAndUserId(noteId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOTE_NOT_FOUND));
        return toNoteItems(userId, List.of(note)).get(0);
    }

    /**
     * 발행된 아티클에 연결된 요약 노트를 조회한다. 미작성 시 {@code note}는 {@code null}이다.
     */
    public ArticleSummaryNoteResponse getArticleSummary(Long articleId) {
        Long userId = currentUserProvider.getCurrentUserId();
        Article article = articleRepository.findById(articleId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ARTICLE_NOT_FOUND));
        if (!article.isPublished()) {
            throw new BusinessException(ErrorCode.ARTICLE_NOT_FOUND);
        }
        NoteItem noteItem = noteRepository.findByUserIdAndArticleId(userId, articleId)
                .map(note -> toNoteItems(userId, List.of(note)).get(0))
                .orElse(null);
        return new ArticleSummaryNoteResponse(noteItem);
    }

    /**
     * 노트 엔티티 목록에 카테고리와 아티클 제목을 1회씩 배치 조립해 DTO 목록으로 변환한다.
     */
    public List<NoteItem> toNoteItems(Long userId, List<Note> notes) {
        if (notes.isEmpty()) {
            return List.of();
        }
        Set<Long> categoryIds = notes.stream()
                .map(Note::getCategoryId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, Category> categoryById = categoryIds.isEmpty()
                ? Map.of()
                : categoryRepository.findAllByUserIdAndIdIn(userId, categoryIds).stream()
                .collect(Collectors.toMap(Category::getId, category -> category));

        Set<Long> articleIds = notes.stream()
                .map(Note::getArticleId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, String> articleTitleById = articleIds.isEmpty()
                ? Map.of()
                : articleRepository.findAllByIdIn(articleIds).stream()
                .collect(Collectors.toMap(Article::getId, Article::getTitle));

        return notes.stream()
                .map(note -> {
                    Category category = note.getCategoryId() == null ? null : categoryById.get(note.getCategoryId());
                    String articleTitle = note.getArticleId() == null ? null : articleTitleById.get(note.getArticleId());
                    return new NoteItem(
                            note.getId(),
                            note.getArticleId(),
                            articleTitle,
                            category == null ? null : category.getId(),
                            category == null ? null : category.getName(),
                            category == null ? null : category.getColorHex(),
                            note.getNoteType(),
                            note.getTitle(),
                            note.getContentMd(),
                            note.getRecordedDate(),
                            note.getVersion(),
                            KstTimeConverter.toOffsetDateTime(note.getCreatedAt()),
                            KstTimeConverter.toOffsetDateTime(note.getUpdatedAt())
                    );
                })
                .toList();
    }
}
