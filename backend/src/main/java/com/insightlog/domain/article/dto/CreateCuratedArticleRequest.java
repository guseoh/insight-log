package com.insightlog.domain.article.dto;

import com.insightlog.domain.article.entity.ArticleStatus;
import com.insightlog.domain.article.entity.BlockType;
import com.insightlog.domain.article.entity.RelatedResource;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

/**
 * 데일리 큐레이션 아티클(Codex/Dots 자동화 파이프라인 포함) 생성 요청 DTO.
 */
public record CreateCuratedArticleRequest(
        @NotBlank @Size(max = 200) String title,
        @Size(max = 300) String subtitle,
        @NotBlank @Size(max = 50) String defaultCategoryName,
        ArticleStatus status,
        LocalDate publishDate,
        @Min(1) @Max(120) Integer estimatedReadMinutes,
        @NotEmpty List<@Valid BlockInput> blocks,
        List<String> keyTakeaways,
        List<String> reflectionPrompts,
        List<RelatedResource> relatedResources
) {

    /**
     * 아티클을 구성하는 개별 본문 블록 입력 DTO.
     */
    public record BlockInput(
            @NotNull BlockType blockType,
            @NotBlank String contentText
    ) {
    }
}
