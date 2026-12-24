package com.insightlog.domain.library.port;

import com.insightlog.domain.library.entity.LibraryEntry;

import java.time.LocalDateTime;

/**
 * 읽기·주석 활동 발생 시 서재 항목의 최근 활동 시각 동기화 및 시드 글 자동 연결을 담당하는 포트 인터페이스.
 * 추후 Transactional Outbox 및 비동기 메시징 컨슈머로 교체할 수 있다.
 */
public interface LibraryActivitySyncPort {

    /**
     * 해당 사용자·아티클의 서재 항목이 이미 존재할 경우에만 {@code last_activity_at}을 갱신한다.
     *
     * @param userId 사용자 ID
     * @param articleId 아티클 ID
     * @param now 갱신 시각(KST 기준)
     */
    void touchIfExists(Long userId, Long articleId, LocalDateTime now);

    /**
     * 서재 항목이 없으면 시드 리더 항목으로 자동 연결하고, 있으면 {@code last_activity_at}을 갱신한다.
     *
     * @param userId 사용자 ID
     * @param articleId 아티클 ID
     * @param title 아티클 제목
     * @param now 갱신 시각(KST 기준)
     * @return 확보 또는 갱신된 서재 항목
     */
    LibraryEntry ensureSeedEntryAndTouch(Long userId, Long articleId, String title, LocalDateTime now);
}
