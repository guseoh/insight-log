/**
 * 아티클 리더 동적 라우트 페이지({@code /articles/[articleId]}).
 * Next.js 16 {@code cacheComponents: true} 규칙을 충족하기 위해 클라이언트 훅 사용 뷰를 {@link Suspense}로 감싼다.
 */

import { Suspense } from "react";
import { ArticleReaderView } from "@/components/reader/ArticleReaderView";

export default function ArticleDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-[680px] space-y-5 px-4 py-10 sm:px-6">
          <div className="h-8 w-3/4 animate-pulse rounded bg-zinc-200/70" />
          <div className="h-24 animate-pulse rounded bg-zinc-200/50" />
        </main>
      }
    >
      <ArticleReaderView />
    </Suspense>
  );
}
