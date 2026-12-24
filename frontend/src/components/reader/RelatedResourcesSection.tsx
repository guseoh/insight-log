"use client";

/**
 * 아티클 하단에 관련 자료({@code PERSONAL_BLOG}, {@code EXPERT_ARTICLE}, {@code BOOK})와
 * 핵심 요약·생각 질문을 보조 정보로 렌더링하는 컴포넌트.
 */

import type { RelatedResource, RelatedResourceType } from "@/lib/api/types";

const RESOURCE_LABEL: Record<RelatedResourceType, string> = {
  PERSONAL_BLOG: "개인 글",
  EXPERT_ARTICLE: "전문 자료",
  BOOK: "책",
};

interface RelatedResourcesSectionProps {
  relatedResources: RelatedResource[];
  keyTakeaways: string[];
  reflectionPrompts: string[];
}

export function RelatedResourcesSection({
  relatedResources,
  keyTakeaways,
  reflectionPrompts,
}: RelatedResourcesSectionProps) {
  const hasAny =
    relatedResources.length > 0 || keyTakeaways.length > 0 || reflectionPrompts.length > 0;
  if (!hasAny) {
    return null;
  }

  return (
    <aside className="mt-12 space-y-8 border-t border-[var(--border-subtle)] pt-8">
      {relatedResources.length > 0 ? (
        <section aria-labelledby="related-resources-heading" className="space-y-4">
          <h2 id="related-resources-heading" className="text-base font-semibold text-[var(--ink-primary)]">
            다른 관점으로 더 읽기
          </h2>
          <ul className="space-y-3">
            {relatedResources.map((resource, index) => (
              <li
                key={`${resource.type}-${resource.title}-${index}`}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700">
                    {RESOURCE_LABEL[resource.type]}
                  </span>
                  {resource.author ? <span>{resource.author}</span> : null}
                </div>
                {resource.url ? (
                  <a
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-sm font-medium text-[var(--ink-primary)] underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700"
                  >
                    {resource.title} ↗
                  </a>
                ) : (
                  <p className="mt-2 text-sm font-medium text-[var(--ink-primary)]">{resource.title}</p>
                )}
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">{resource.reason}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {keyTakeaways.length > 0 ? (
        <section aria-labelledby="takeaways-heading" className="space-y-3">
          <h2 id="takeaways-heading" className="text-base font-semibold text-[var(--ink-primary)]">
            핵심 포인트
          </h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[var(--ink-secondary)]">
            {keyTakeaways.map((item, idx) => (
              <li key={`takeaway-${idx}`}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {reflectionPrompts.length > 0 ? (
        <section aria-labelledby="prompts-heading" className="space-y-3">
          <h2 id="prompts-heading" className="text-base font-semibold text-[var(--ink-primary)]">
            함께 생각해 볼 질문
          </h2>
          <ul className="space-y-2">
            {reflectionPrompts.map((prompt, idx) => (
              <li
                key={`prompt-${idx}`}
                className="rounded-xl bg-zinc-100/80 px-4 py-3 text-sm leading-relaxed text-[var(--ink-secondary)]"
              >
                {prompt}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </aside>
  );
}
