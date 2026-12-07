package com.insightlog.domain.article.entity;

public record RelatedResource(
        RelatedResourceType type,
        String title,
        String url,
        String author,
        String reason
) {
}
