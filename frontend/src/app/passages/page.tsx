"use client";

/** 저장 문장과 주석을 색상별로 찾고 정확한 원문으로 돌아가는 화면. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchPassages, type Passage } from "@/lib/api/client";

type LocalSummarizer = {
  availability(): Promise<string>;
  create(): Promise<{ summarize(text: string): Promise<string>; destroy(): void }>;
};

/** 사용자가 선택한 경우에만 브라우저에 설치된 요약 모델을 실행한다. */
function PassageSummary({ rows }: { rows: Passage[] }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const summarize = async () => {
    const model = (window as Window & { Summarizer?: LocalSummarizer }).Summarizer;
    setBusy(true);
    try {
      if (!model || await model.availability() !== "available") {
        setMessage("이 브라우저에는 사용할 수 있는 내장 요약 모델이 없습니다.");
        return;
      }
      const engine = await model.create();
      try {
        setMessage(await engine.summarize(rows.slice(0, 5).map(p => p.selectedText).join("\n").slice(0, 4000)));
      } finally { engine.destroy(); }
    } catch { setMessage("요약에 실패했습니다. 문장 수나 언어 지원을 확인하세요."); }
    finally { setBusy(false); }
  };
  return <section className="space-y-2 text-sm">
    <button className="archive-control" disabled={busy} onClick={summarize}>
      {busy ? "요약 중…" : "브라우저 AI로 상위 문장 요약 (최대 5개 · 4천 자)"}
    </button>
    {message && <p role="status" className="whitespace-pre-wrap">{message}</p>}
  </section>;
}

const colors = { YELLOW: "노랑", GREEN: "초록", BLUE: "파랑", PINK: "분홍" };

export default function PassagesPage() {
  const [rows, setRows] = useState<Passage[]>();
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const [color, setColor] = useState("");
  const [memo, setMemo] = useState(false);
  useEffect(() => {
    let live = true;
    fetchPassages().then(data => { if (live) setRows(data); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);
  const matches = rows?.filter(p => (!memo || p.inlineMemo) && (!color || p.color === color) &&
    [p.articleTitle, p.selectedText, p.inlineMemo].join(" ").toLowerCase().includes(q.trim().toLowerCase()));
  return <main className="mx-auto w-full max-w-3xl space-y-5 p-5">
    <h1 className="text-2xl font-bold">표시한 문장</h1>
    <div className="flex flex-wrap items-center gap-3">
      <input className="archive-control min-w-0 flex-1" aria-label="문장 검색" placeholder="글 제목, 문장, 주석" value={q} onChange={e => setQ(e.target.value)}/>
      <select className="archive-control" aria-label="표시 색상" value={color} onChange={e => setColor(e.target.value)}>
        <option value="">모든 색상</option>
        {Object.entries(colors).map(([id,label]) => <option key={id} value={id}>{label}</option>)}
      </select>
      <label><input type="checkbox" checked={memo} onChange={e => setMemo(e.target.checked)}/> 주석 있음</label>
    </div>
    {matches && matches.length > 0 && <PassageSummary key={JSON.stringify([q, color, memo])} rows={matches}/>}
    {failed ? <button onClick={() => location.reload()}>조회 실패 · 다시 시도</button> :
      !matches ? "불러오는 중…" : !matches.length ? "조건에 맞는 문장이 없습니다." :
      matches.map(p => <Link key={p.highlightId} className="block space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 hover:border-[var(--accent-brand)]"
        href={`/articles/${p.articleId}?highlightId=${p.highlightId}&quote=${encodeURIComponent(p.selectedText)}`}>
        <p className="text-xs text-[var(--ink-secondary)]">{p.createdAt.slice(0,10)} · {colors[p.color as keyof typeof colors]}</p>
        <blockquote className="whitespace-pre-wrap break-words text-lg leading-8">{p.selectedText}</blockquote>
        {p.inlineMemo && <p className="whitespace-pre-wrap break-words text-sm">{p.inlineMemo}</p>}
        <p className="text-sm text-[var(--accent-brand)]">{p.articleTitle} →</p>
      </Link>)}
  </main>;
}
