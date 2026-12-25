/**
 * 통합 노트 목록·작성·편집 페이지({@code /notes}).
 */

import { Suspense } from "react";
import { NotesView } from "@/components/notes/NotesView";

export default function NotesPage() {
  return <Suspense fallback={<p role="status">노트를 불러오는 중…</p>}><NotesView /></Suspense>;
}
