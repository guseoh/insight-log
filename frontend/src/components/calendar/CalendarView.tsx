"use client";

/**
 * 월별 학습 활동 캘린더({@code /calendar}) 뷰 컴포넌트.
 * Next.js 16 {@code cacheComponents: true} 정적 프리렌더 호환을 위해 초기 월은 서버({@code GET /api/v1/calendar})가
 * KST 현재 월 기준으로 결정해 반환하도록 위임한다.
 */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ApiError, fetchMonthlyCalendar, toApiError } from "@/lib/api/client";
import type { ActivityType, CalendarDaySummary, CalendarResponse } from "@/lib/api/types";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

const ACTIVITY_LABELS: Record<ActivityType, string> = {
  HIGHLIGHT_CREATED: "하이라이트 표시",
  ARTICLE_SUMMARY_SAVED: "아티클 요약 저장",
  ARTICLE_COMPLETED: "아티클 완독",
  DIRECT_MEMO_SAVED: "직접 메모 저장",
};

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + delta, 1));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function buildMonthCells(ym: string): Array<string | null> {
  const [year, month] = ym.split("-").map(Number);
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: Array<string | null> = [];
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push(null);
  }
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
        if (!cancelled) {
          setError(toApiError(err, "학습 캘린더를 불러오지 못했습니다."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [requestedMonth]);

  const activeMonth = requestedMonth ?? data?.month ?? null;

  const dayMap = useMemo(() => {
    const map = new Map<string, CalendarDaySummary>();
    for (const day of data?.days ?? []) {
      map.set(day.date, day);
    }
    return map;
  }, [data]);

  const cells = useMemo(() => (activeMonth ? buildMonthCells(activeMonth) : []), [activeMonth]);
  const selectedDay = selectedDate ? dayMap.get(selectedDate) ?? null : null;

  const handleShiftMonth = (delta: number) => {
    if (!activeMonth) return;
    setLoading(true);
    setError(null);
    setRequestedMonth(shiftMonth(activeMonth, delta));
  };

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">학습 캘린더</h1>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          날짜별 하이라이트·요약·완독·메모 기록을 조용히 되돌아봅니다.
        </p>
      </header>

      <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!activeMonth}
              onClick={() => handleShiftMonth(-1)}
              className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:bg-zinc-50 hover:text-[var(--ink-primary)] disabled:opacity-40"
            >
              ← 이전 달
            </button>
            <h2 className="min-w-[88px] text-center text-base font-semibold text-[var(--ink-primary)]">
              {activeMonth ?? "---- --"}
            </h2>
            <button
              type="button"
              disabled={!activeMonth}
              onClick={() => handleShiftMonth(1)}
              className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:bg-zinc-50 hover:text-[var(--ink-primary)] disabled:opacity-40"
            >
              다음 달 →
            </button>
          </div>
          {data ? (
            <div className="flex items-center gap-3 text-xs text-[var(--ink-secondary)]">
              <span>활동 일수 <strong className="text-[var(--ink-primary)]">{data.activeDays}일</strong></span>
              <span>총 기록 <strong className="text-[var(--ink-primary)]">{data.totalActivities}건</strong></span>
            </div>
          ) : null}
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50/70 px-3 py-2 text-xs text-red-800"
          >
            {error.message}
          </div>
        ) : null}

        {loading || !activeMonth ? (
          <div className="h-56 animate-pulse rounded-xl bg-zinc-100" />
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[var(--ink-muted)]">
              {WEEKDAYS.map((weekday) => (
                <div key={weekday} className="py-1">
                  {weekday}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((dateStr, index) => {
                if (!dateStr) {
                  return <div key={`empty-${index}`} className="h-12 sm:h-14" />;
                }
                const dayNumber = Number(dateStr.slice(-2));
                const summary = dayMap.get(dateStr);
                const active = selectedDate === dateStr;
                const count = summary?.totalCount ?? 0;

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => setSelectedDate(dateStr)}
                    aria-label={`${dateStr}, 활동 ${count}건`}
                    className={`flex h-12 flex-col items-center justify-between rounded-xl border p-1.5 text-xs transition-colors sm:h-14 ${
                      active
                        ? "border-zinc-900 bg-zinc-900 text-white"
                        : count > 0
                          ? "border-amber-200 bg-amber-50/70 text-[var(--ink-primary)] hover:border-amber-400"
                          : "border-transparent bg-[var(--bg-paper)] text-[var(--ink-secondary)] hover:border-[var(--border-subtle)]"
                    }`}
                  >
                    <span className="font-medium">{dayNumber}</span>
                    {count > 0 ? (
                      <span
                        className={`rounded-full px-1.5 text-[10px] font-semibold ${
                          active ? "bg-white text-zinc-900" : "bg-amber-200 text-amber-950"
                        }`}
                      >
                        {count}
                      </span>
                    ) : (
                      <span className="h-3" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
          {selectedDate ? `${selectedDate} 활동 기록` : "선택된 날짜의 활동 기록"}
        </h2>
        {!selectedDay ? (
          <p className="text-sm text-[var(--ink-secondary)]">
            {data && data.totalActivities === 0
              ? "이번 달에 기록된 활동이 아직 없습니다."
              : "활동 배지가 있는 날짜를 선택하면 상세 기록을 볼 수 있습니다."}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {selectedDay.activities.map((activity) => {
              const href =
                activity.targetType === "ARTICLE"
                  ? `/articles/${activity.targetId}`
                  : "/notes";
              return (
                <li key={activity.id}>
                  <Link
                    href={href}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3.5 py-3 transition-colors hover:border-zinc-400"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                        <span className="font-medium text-[var(--ink-secondary)]">
                          {ACTIVITY_LABELS[activity.activityType]}
                        </span>
                        {activity.categoryName && activity.categoryColorHex ? (
                          <span className="inline-flex items-center gap-1">
                            <span
                              aria-hidden="true"
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: activity.categoryColorHex }}
                            />
                            {activity.categoryName}
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-sm font-medium text-[var(--ink-primary)]">
                        {activity.targetTitle}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-[var(--ink-muted)]">이동 →</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
