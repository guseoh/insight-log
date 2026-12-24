package com.insightlog.domain.library.adapter;

import com.insightlog.domain.library.entity.LibraryEntry;
import com.insightlog.domain.library.port.LibraryActivitySyncPort;
import com.insightlog.domain.library.repository.LibraryEntryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * 현재 DB 트랜잭션 안에서 {@code library_entries.last_activity_at}을 동기 갱신하는
 * {@link LibraryActivitySyncPort} MVP 구현체.
 */
@Component
@RequiredArgsConstructor
public class SyncLibraryActivityAdapter implements LibraryActivitySyncPort {

    private final LibraryEntryRepository libraryEntryRepository;

    @Override
    public void touchIfExists(Long userId, Long articleId, LocalDateTime now) {
        libraryEntryRepository.findByUserIdAndArticleId(userId, articleId)
                .ifPresent(entry -> entry.touchActivity(now));
    }

    @Override
    public LibraryEntry ensureSeedEntryAndTouch(Long userId, Long articleId, String title, LocalDateTime now) {
        return libraryEntryRepository.findByUserIdAndArticleId(userId, articleId)
                .map(entry -> {
                    entry.touchActivity(now);
                    return entry;
                })
                .orElseGet(() -> libraryEntryRepository.save(
                        LibraryEntry.createFromSeed(userId, articleId, title, now)
                ));
    }
}
