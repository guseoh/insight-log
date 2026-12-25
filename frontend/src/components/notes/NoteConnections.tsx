"use client";

/** 본문에서 태그와 연결을 찾고 이 기기에 보관한 이전 버전을 복원한다. */
import { useState } from "react";
import type { NoteItem } from "@/lib/api/types";

function tags(text: string) {
  return new Set(Array.from(text.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu), m => m[1].toLowerCase()));
}

export function historyOf(id: string): NoteItem[] {
  try {
    const rows = JSON.parse(localStorage.getItem("insight:versions:" + id) ?? "[]");
    return Array.isArray(rows) ? rows.filter(n => n?.id === id && typeof n.contentMd === "string") : [];
  } catch { return []; }
}

export function keepVersion(note: NoteItem) {
  const versions = [note, ...historyOf(note.id)].slice(0, 10);
  try {
    localStorage.setItem("insight:versions:" + note.id, JSON.stringify(versions));
    return true;
  } catch { return false; }
}

type Props = {
  id: string;
  title: string;
  content: string;
  notes: NoteItem[];
  onTag: (tag: string) => void;
  onOpen: (note: NoteItem) => void;
  onRestore: (note: NoteItem) => void;
  onInsert: (text: string) => void;
};

export function NoteConnections({ id, title, content, notes, onTag, onOpen, onRestore, onInsert }: Props) {
  const [versions] = useState(() => historyOf(id));
  const own = tags(content);
  const candidates = notes.filter(note => note.id !== id);
  const linked = candidates.filter(note => content.includes("[[" + note.title + "]]"));
  const related = candidates.filter(n => !linked.includes(n)).map(note => ({
    note,
    score: [...tags(note.contentMd)].filter(t => own.has(t)).length +
      (title && note.contentMd.includes("[[" + title + "]]") ? 5 : 0),
  })).filter(row => row.score > 0).sort((a,b) => b.score - a.score).slice(0,3);
  return <details className="mx-5 mt-2 max-h-44 shrink-0 overflow-auto text-sm">
    <summary className="cursor-pointer text-[var(--ink-secondary)]">태그 {own.size} · 연결 {linked.length} · 추천 {related.length} · 수정 이력</summary>
    <div className="flex flex-wrap items-center gap-2 py-2">
      <span>본문에 #태그 또는 [[노트 제목]] 입력</span>
      {[...own].map(tag => <button key={tag} className="archive-control" onClick={() => onTag("#" + tag)}>#{tag}</button>)}
      <select className="archive-control max-w-full" aria-label="노트 연결 추가" value="" onChange={e => {
        const target = candidates.find(n => n.id === e.target.value);
        if (target) onInsert("[[" + target.title + "]]");
      }}>
        <option value="">연결 추가</option>
        {candidates.map(n => <option key={n.id} value={n.id}>{n.title}</option>)}
      </select>
      {[...linked, ...related.map(r => r.note)].map(n =>
        <button key={n.id} className="archive-control" onClick={() => onOpen(n)}>{linked.includes(n) ? "연결" : "추천"} · {n.title}</button>)}
    </div>
    <p>이 기기의 이전 버전 · 최대 10개</p>
    {versions.map((v,i) => <button className="archive-control" key={i} onClick={() => {
      if (window.confirm("현재 초안을 이 버전으로 교체할까요? 저장 전까지 서버 내용은 유지됩니다.")) onRestore(v);
    }}>{v.updatedAt.slice(0,16).replace("T"," ")} · {v.title} 복원</button>)}
  </details>;
}
