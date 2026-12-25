package com.insightlog.domain.note.repository;

import com.insightlog.domain.note.entity.Note;
import com.insightlog.domain.note.entity.NoteType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * 통합 노트 조회 및 소유권 검증을 담당하는 JPA 리포지토리.
 */
public interface NoteRepository extends JpaRepository<Note, Long> {

    Optional<Note> findByIdAndUserId(Long id, Long userId);

    Optional<Note> findByUserIdAndArticleId(Long userId, Long articleId);

    List<Note> findAllByUserIdOrderByUpdatedAtDescIdDesc(Long userId);

    List<Note> findAllByUserIdAndNoteTypeOrderByUpdatedAtDescIdDesc(Long userId, NoteType noteType);

    List<Note> findAllByUserIdAndCategoryIdOrderByUpdatedAtDescIdDesc(Long userId, Long categoryId);

    List<Note> findAllByUserIdAndNoteTypeAndCategoryIdOrderByUpdatedAtDescIdDesc(
            Long userId,
            NoteType noteType,
            Long categoryId
    );

    List<Note> findAllByUserIdAndIdIn(Long userId, Collection<Long> ids);
}
