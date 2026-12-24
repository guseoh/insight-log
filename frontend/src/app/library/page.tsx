/**
 * 개인 서재 및 통합 검색 페이지({@code /library}).
 * Next.js 16 {@code cacheComponents: true} 규칙을 준수하기 위해 클라이언트 뷰를 {@link Suspense}로 감싼다.
 */

import { Suspense } from "react";
import { LibraryView } from "@/components/library/LibraryView";

export default function LibraryPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl space-y-4 px-4 py-8 sm:px-6">
          <div className="h-8 w-32 animate-pulse rounded bg-zinc-200/70" />
          <div className="h-28 animate-pulse rounded-2xl bg-zinc-200/50" />
        </main>
      }
    >
      <LibraryView />
    </Suspense>
  );
}
