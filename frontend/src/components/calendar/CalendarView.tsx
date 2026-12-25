"use client";

/**
 * 데스크톱 월간 학습 활동 대시보드(`/calendar`) 뷰 컴포넌트.
 * 상단 4개 지표 카드, 확장형 7열 월간 그리드, 우측 일자별 타임라인 인스펙터로 구성된다.
 */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ApiError, fetchMonthlyCalendar, toApiError } from "@/lib/api/client";
import type { ActivityType, CalendarDaySummary, CalendarResponse } from "@/lib/api/types";

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;

const ACTIVITY_META: Record<ActivityType, { label: string; dotColor: string }> = {
  HIGHLIGHT_CREATED: { label: "하이라이트", dotColor: "#eab308" },
  ARTICLE_SUMMARY_SAVED: { label: "요약", dotColor: "#6366f1" },
  ARTICLE_COMPLETED: { label: "완독", dotColor: "#10b981" },
  DIRECT_MEMO_SAVED: { label: "메모", dotColor: "#3b82f6" },
};

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function buildMonthCells(ym: string): Array<string | null> {
  const [year, month] = ym.split("-").map(Number);
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: Array<string | null> = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(`${ym}-${String(day).padStart(2, "0")}`);
  }
  return cells;
}

export function CalendarView() {
  const [requestedMonth, setRequestedMonth] = useState<string | null>(null);
  const [data, setData] = useState<CalendarResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchMonthlyCalendar(requestedMonth ?? undefined)
      .then((response) => {
        if (!cancelled) {
          setData(response);
          setError(null);
          setSelectedDate(
            response.days.length > 0 ? response.days[response.days.length - 1].date : null,
          );
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(toApiError(err, "캘린더를 불러오지 못했습니다."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [requestedMonth]);

  const activeMonth = requestedMonth ?? data?.month ?? null;

  const { dayMap, highlightCount, completedCount, noteCount } = useMemo(() => {
    const map = new Map<string, CalendarDaySummary>();
    let highlights = 0;
    let completed = 0;
    let notes = 0;
    for (const day of data?.days ?? []) {
      map.set(day.date, day);
      highlights += day.countsByType.HIGHLIGHT_CREATED ?? 0;
      completed += day.countsByType.ARTICLE_COMPLETED ?? 0;
      notes +=
        (day.countsByType.ARTICLE_SUMMARY_SAVED ?? 0) +
        (day.countsByType.DIRECT_MEMO_SAVED ?? 0);
    }
    return { dayMap: map, highlightCount: highlights, completedCount: completed, noteCount: notes };
  }, [data]);

  const cells = useMemo(() => (activeMonth ? buildMonthCells(activeMonth) : []), [activeMonth]);
  const topics = new Map<string, number>();
  for (const day of data?.days ?? []) {
    for (const activity of day.activities) {
      const key = activity.categoryName ?? "미분류";
      topics.set(key, (topics.get(key) ?? 0) + 1);
    }
  }
  const ranked = [...topics].sort((a,b) => b[1] - a[1]);
  const selectedDay = selectedDate ? dayMap.get(selectedDate) ?? null : null;

  const handleShiftMonth = (delta: number) => {
    if (!activeMonth) return;
    setLoading(true);
    setError(null);
    setRequestedMonth(shiftMonth(activeMonth, delta));
  };

  return (
    <main className="mx-auto max-w-[1280px] space-y-5 px-3 py-4 sm:px-8 sm:py-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <h1 className="text-xl font-bold tracking-tight text-[var(--ink-primary)]">학습 캘린더</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!activeMonth}
            onClick={() => handleShiftMonth(-1)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-40"
          >
            ← 이전
          </button>
          <span className="min-w-[84px] text-center text-sm font-bold text-[var(--ink-primary)]">
            {activeMonth ?? "---- --"}
          </span>
          <button
            type="button"
            disabled={!activeMonth}
            onClick={() => handleShiftMonth(1)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-40"
          >
            다음 →
          </button>
        </div>
      </header>

      {/* KPI 카드 4종 */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "활동 일수", value: `${data?.activeDays ?? 0}일`, accent: "var(--accent-brand)" },
          { label: "총 기록", value: `${data?.totalActivities ?? 0}건`, accent: "var(--ink-primary)" },
          { label: "하이라이트", value: `${highlightCount}건`, accent: "#eab308" },
          { label: "완독 · 노트", value: `${completedCount + noteCount}건`, accent: "#10b981" },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 shadow-[var(--shadow-sm)]"
          >
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">{kpi.label}</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight" style={{ color: kpi.accent }}>
              {kpi.value}
            </p>
          </div>
        ))}
      </section>

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs">
          {error.message}
        </div>
      ) : null}

      {/* 2단 캘린더 + 타임라인 */}
      {!loading && data && ranked.length > 0 && <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h2 className="font-semibold">{data.month} 독서 회고</h2>
        <p className="text-sm">{data.activeDays}일 동안 글을 {completedCount}회 완독하고 문장 {highlightCount}개를 표시했습니다.</p>
        <div className="flex flex-wrap gap-3 text-sm">{ranked.slice(0,5).map(([name,count]) =>
          <span key={name}>{name} · 활동 {count}건</span>)}</div>
        <details><summary className="cursor-pointer text-sm">이번 달에 다시 읽을 글</summary>
          {[...new Map(data.days.flatMap(d => d.activities).filter(a => a.targetType === "ARTICLE").map(a => [a.targetId,a.targetTitle]))].map(([id,title]) =>
            <Link className="block py-1 text-sm text-[var(--accent-brand)]" key={id} href={"/articles/" + id}>{title}</Link>)}
        </details>
      </section>}
      <section className="grid grid-cols-12 gap-6">
        <div className="col-span-12 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 sm:p-5 shadow-[var(--shadow-sm)] lg:col-span-8">
          <div className="mb-3 flex items-center justify-end gap-4 text-[11px] text-[var(--ink-muted)]">
            {Object.entries(ACTIVITY_META).map(([key, meta]) => (
              <span key={key} className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.dotColor }} />
                {meta.label}
              </span>
            ))}
          </div>

          {loading || !activeMonth ? (
            <div className="h-[460px] animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
          ) : (
            <div>
              <div className="mb-2 grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-[10px] font-semibold tracking-wider text-[var(--ink-muted)]">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="py-1">
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {cells.map((dateStr, idx) => {
                  if (!dateStr) {
                    return <div key={`empty-${idx}`} className="h-16 sm:h-24 rounded-xl bg-[var(--bg-subtle)]/25" />;
                  }
                  const dayNum = Number(dateStr.slice(-2));
                  const summary = dayMap.get(dateStr);
                  const active = selectedDate === dateStr;
                  const count = summary?.totalCount ?? 0;

                  return (
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => setSelectedDate(dateStr)}
                      aria-label={`${dateStr}, 활동 ${count}건`}
                      className={`flex h-16 sm:h-24 flex-col justify-between rounded-xl border p-1 sm:p-2.5 text-left transition-all ${
                        active
                          ? "border-[var(--accent-brand)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent-brand)]/40"
                          : count > 0
                            ? "border-[var(--border-subtle)] bg-[var(--bg-app)] hover:border-[var(--border-strong)]"
                            : "border-transparent bg-[var(--bg-subtle)]/35 hover:border-[var(--border-subtle)]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-semibold ${
                            active
                              ? "text-[var(--accent-brand)]"
                              : count > 0
                                ? "text-[var(--ink-primary)]"
                                : "text-[var(--ink-muted)]"
                          }`}
                        >
                          {dayNum}
                        </span>
                        {count > 0 ? (
                          <span className="hidden sm:inline rounded-full bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ink-primary)] ring-1 ring-[var(--border-subtle)]">
                            {count}
                          </span>
                        ) : null}
                      </div>

                      {summary ? (
                        <div className="flex flex-wrap gap-1">
                          {(Object.keys(summary.countsByType) as ActivityType[]).map((type) => (
                            <span
                              key={type}
                              title={`${ACTIVITY_META[type].label} ${summary.countsByType[type]}건`}
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: ACTIVITY_META[type].dotColor }}
                            />
                          ))}
                        </div>
                      ) : (
                        <span />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 우측 일자별 상세 타임라인 */}
        <aside className="col-span-12 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)] lg:col-span-4">
          <h2 className="border-b border-[var(--border-subtle)] pb-3 text-sm font-bold text-[var(--ink-primary)]">
            {selectedDate ?? "날짜 선택"}
          </h2>

          {!selectedDay ? (
            <p className="py-16 text-center text-xs text-[var(--ink-muted)]">기록 없음</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {selectedDay.activities.map((activity) => {
                const meta = ACTIVITY_META[activity.activityType];
                const href =
                  activity.targetType === "ARTICLE" ? `/articles/${activity.targetId}` : "/notes?noteId=" + activity.targetId;
                return (
                  <li key={activity.id}>
                    <Link
                      href={href}
                      className="flex flex-col gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3.5 transition-colors hover:border-[var(--border-strong)]"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-secondary)]">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.dotColor }} />
                          {meta.label}
                          <span className="font-normal tabular-nums text-[var(--ink-muted)]">
                            {activity.createdAt.slice(11, 16)}
                          </span>
                        </span>
                        {activity.categoryName && activity.categoryColorHex ? (
                          <span className="inline-flex items-center gap-1 text-[var(--ink-muted)]">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: activity.categoryColorHex }}
                            />
                            {activity.categoryName}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[13px] font-semibold leading-snug text-[var(--ink-primary)]">
                        {activity.targetTitle}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </section>
    </main>
  );
}
