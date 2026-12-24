package com.insightlog.domain.article.entity;

/**
 * 아티클에 연결된 다른 관점의 자료(개인 블로그, 전문 자료, 책)와 연결 이유를 표현하는 값 객체.
 */
public record RelatedResource(
        RelatedResourceType type,
        String title,
        String url,
        String author,
        String reason
) {
}
