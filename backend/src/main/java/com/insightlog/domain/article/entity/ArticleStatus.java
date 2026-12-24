package com.insightlog.domain.article.entity;

/**
 * 아티클의 발행 및 노출 생명주기 상태를 표현하는 열거형.
 */
public enum ArticleStatus {
    DRAFT,
    SCHEDULED,
    PUBLISHED,
    ARCHIVED
}
