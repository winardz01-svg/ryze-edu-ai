"use client";

import { useMemo, useState } from "react";
import { BarChart3, CalendarDays, ChevronDown, Clock, Flame, Layers, TrendingUp } from "lucide-react";

export interface ActivitySession {
  id: string;
  createdAt: number;
  topic: string;
}

export interface ActivityMisconception {
  key: string;
  label: string;
  topic: string;
  count: number;
  resolved: boolean;
  lastSeen: number;
}

const DAY_MS = 86_400_000;

function startOfDay(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function shortDay(ms: number): string {
  return new Date(ms).toLocaleDateString("en-GB", { weekday: "short" });
}

function fullDay(ms: number): string {
  return new Date(ms).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

function pct(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

/**
 * Real study activity from saved sessions and tracked misconceptions.
 * Nothing here is sampled or invented: every value comes from the student's own browser data.
 */
export function StudyActivity({
  now,
  sessions,
  misconceptions,
}: {
  now: number | null;
  sessions: ActivitySession[];
  misconceptions: ActivityMisconception[];
}) {
  const [range, setRange] = useState<7 | 14 | 30>(14);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const byDay = useMemo(() => {
    const map = new Map<string, { count: number; topics: string[] }>();
    for (const session of sessions) {
      const key = dayKey(session.createdAt);
      const row = map.get(key) ?? { count: 0, topics: [] };
      row.count += 1;
      if (session.topic) row.topics.push(session.topic);
      map.set(key, row);
    }
    return map;
  }, [sessions]);

  if (now === null) {
    return (
      <div className="ws-surface flex min-h-[180px] items-center justify-center p-6 text-xs text-[var(--muted)]">
        Loading activity…
      </div>
    );
  }

  const today = startOfDay(now);
  const rangeDays = range;
  const chartDays = Array.from({ length: rangeDays }, (_, i) => today - (rangeDays - 1 - i) * DAY_MS);
  const chartCounts = chartDays.map((day) => byDay.get(dayKey(day))?.count ?? 0);
  const maxCount = Math.max(1, ...chartCounts);

  // Week starts on Monday.
  const weekdayIndex = (new Date(today).getDay() + 6) % 7;
  const weekStart = today - weekdayIndex * DAY_MS;
  const weekDays = Array.from({ length: 7 }, (_, i) => weekStart + i * DAY_MS);
  const weekSessions = sessions.filter((s) => s.createdAt >= weekStart && s.createdAt < weekStart + 7 * DAY_MS);
  const weekActiveDays = weekDays.filter((day) => (byDay.get(dayKey(day))?.count ?? 0) > 0).length;

  // 12-week calendar grid, aligned by week columns.
  const weeksBack = 12;
  const gridStart = weekStart - (weeksBack - 1) * 7 * DAY_MS;
  const calendarCells = Array.from({ length: weeksBack * 7 }, (_, i) => gridStart + i * DAY_MS);
  const calendarMax = Math.max(
    1,
    ...calendarCells.map((day) => byDay.get(dayKey(day))?.count ?? 0),
  );

  const topicMap = new Map<string, { topic: string; total: number; cleared: number }>();
  for (const m of misconceptions) {
    const name = m.topic || "General";
    const row = topicMap.get(name) ?? { topic: name, total: 0, cleared: 0 };
    row.total += 1;
    if (m.resolved) row.cleared += 1;
    topicMap.set(name, row);
  }
  const topics = [...topicMap.values()].sort((a, b) => b.total - a.total);

  const topTopic = (() => {
    const counts = new Map<string, number>();
    for (const s of sessions) counts.set(s.topic, (counts.get(s.topic) ?? 0) + 1);
    let best = "";
    let bestCount = 0;
    for (const [topic, count] of counts) {
      if (count > bestCount) {
        best = topic;
        bestCount = count;
      }
    }
    return best;
  })();

  const selected = selectedDay === null ? null : { day: selectedDay, row: byDay.get(dayKey(selectedDay)) };

  return (
    <section className="space-y-5" aria-labelledby="activity-title">
      {/* Weekly summary */}
      <div
        className="ws-surface ws-pop overflow-hidden p-5 sm:p-6"
        style={{ "--pop-index": 1 } as React.CSSProperties}
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="ws-label">This week</p>
            <h2 id="activity-title" className="serif mt-1 text-2xl leading-tight">
              Study activity
            </h2>
          </div>
          <span className="rounded-full border border-[var(--line)] bg-[var(--ivory)] px-3 py-1 text-xs font-semibold text-[var(--muted)]">
            From your saved sessions
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <SummaryTile icon={Layers} label="Sessions this week" value={weekSessions.length} />
          <SummaryTile icon={CalendarDays} label="Active days" value={`${weekActiveDays} / 7`} />
          <SummaryTile icon={Flame} label="Total sessions" value={sessions.length} />
          <SummaryTile icon={TrendingUp} label="Most studied" value={topTopic || "—"} text />
        </div>

        {sessions.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--ivory)]/60 p-5 text-center">
            <BarChart3 className="mx-auto h-5 w-5 text-[var(--accent-ink)]" aria-hidden />
            <p className="mt-2 text-sm font-semibold">No activity recorded yet</p>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[var(--muted)]">
              Build a study pack and your sessions will appear here as a weekly chart and calendar.
            </p>
          </div>
        ) : (
          <>
            {/* Activity bar chart */}
            <div className="mt-5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold">Sessions per day</p>
                <div
                  role="group"
                  aria-label="Chart date range"
                  className="flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--ivory)] p-0.5"
                >
                  {([7, 14, 30] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={rangeDays === option}
                      onClick={() => {
                        setRange(option);
                        setSelectedDay(null);
                      }}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        rangeDays === option
                          ? "bg-[var(--ink)] text-[var(--ivory)]"
                          : "text-[var(--muted)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {option} days
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex h-32 items-end gap-[3px] rounded-lg border border-[var(--line)] bg-white px-2 pb-2 pt-3 sm:gap-1">
                {chartDays.map((day, index) => {
                  const count = chartCounts[index];
                  const height = count === 0 ? 2 : Math.max(8, Math.round((count / maxCount) * 100));
                  const isToday = day === today;
                  const active = selectedDay === day;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDay(active ? null : day)}
                      title={`${fullDay(day)}: ${count} session${count === 1 ? "" : "s"}`}
                      aria-label={`${fullDay(day)}: ${count} session${count === 1 ? "" : "s"}`}
                      className="group flex h-full flex-1 flex-col items-center justify-end gap-1 rounded-sm outline-none"
                    >
                      <span
                        className={`w-full rounded-t-sm transition-all duration-500 ease-out ${
                          count === 0
                            ? "bg-[var(--line)]"
                            : active || isToday
                              ? "bg-[var(--accent)]"
                              : "bg-[var(--ink)]/70 group-hover:bg-[var(--accent-ink)]"
                        }`}
                        style={{ height: `${height}%` }}
                      />
                      {rangeDays === 7 || index % (rangeDays > 14 ? 5 : 2) === 0 || index === chartDays.length - 1 ? (
                        <span className="font-mono text-[9px] leading-none text-[var(--muted)]">
                          {rangeDays === 7 ? shortDay(day)[0] : `${new Date(day).getDate()}`}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-[var(--muted)]" aria-live="polite">
                {selected ? (
                  <>
                    <span className="font-semibold text-[var(--ink)]">{fullDay(selected.day)}</span>:{" "}
                    {selected.row
                      ? `${selected.row.count} session${selected.row.count === 1 ? "" : "s"} — ${selected.row.topics.join(", ")}`
                      : "no sessions recorded"}
                  </>
                ) : (
                  "Select a bar to see the sessions on that day."
                )}
              </p>
            </div>

            {/* Calendar heatmap */}
            <div className="mt-5 rounded-xl border border-[var(--line)] bg-white p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-bold">
                  <CalendarDays className="h-4 w-4 text-[var(--accent-ink)]" aria-hidden />
                  Study calendar
                </p>
                <span className="text-[11px] text-[var(--muted)]">Last 12 weeks</span>
              </div>
              <div className="no-scrollbar overflow-x-auto pb-1">
                <div className="flex min-w-[540px] gap-[3px]">
                  {Array.from({ length: weeksBack }, (_, week) => (
                    <div key={week} className="flex flex-1 flex-col gap-[3px]">
                      {Array.from({ length: 7 }, (_, weekday) => {
                        const day = calendarCells[week * 7 + weekday];
                        if (day > today) return <span key={day} className="h-4 w-full" aria-hidden />;
                        const count = byDay.get(dayKey(day))?.count ?? 0;
                        const level = count === 0 ? 0 : Math.min(4, Math.ceil((count / calendarMax) * 4));
                        const shades = [
                          "bg-[var(--ivory)] border border-[var(--line)]",
                          "bg-[var(--accent-soft)]",
                          "bg-[var(--accent)]/60",
                          "bg-[var(--accent)]/80",
                          "bg-[var(--accent-ink)]",
                        ];
                        return (
                          <span
                            key={day}
                            title={`${fullDay(day)}: ${count} session${count === 1 ? "" : "s"}`}
                            aria-label={`${fullDay(day)}: ${count} session${count === 1 ? "" : "s"}`}
                            role="img"
                            className={`h-4 w-full rounded-[3px] transition-transform hover:scale-110 ${shades[level]}`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-3 flex items-center justify-end gap-1.5 text-[10px] text-[var(--muted)]">
                <span>Less</span>
                <span className="h-3 w-3 rounded-[3px] border border-[var(--line)] bg-[var(--ivory)]" />
                <span className="h-3 w-3 rounded-[3px] bg-[var(--accent-soft)]" />
                <span className="h-3 w-3 rounded-[3px] bg-[var(--accent)]/60" />
                <span className="h-3 w-3 rounded-[3px] bg-[var(--accent)]/80" />
                <span className="h-3 w-3 rounded-[3px] bg-[var(--accent-ink)]" />
                <span>More</span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Topic progress indicators */}
      <div
        className="ws-surface ws-pop p-5 sm:p-6"
        style={{ "--pop-index": 2 } as React.CSSProperties}
      >
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="ws-label">Subject &amp; topic progress</p>
            <h2 className="serif mt-1 text-2xl leading-tight">Where you stand</h2>
          </div>
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--muted)]">
            <Clock className="h-3 w-3" aria-hidden />
            Tracked misconceptions
          </span>
        </div>

        {topics.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--ivory)]/60 p-4 text-sm leading-relaxed text-[var(--muted)]">
            No topics tracked yet. When a quiz answer or Socratic explanation shows a misconception, its topic
            and progress will appear here.
          </p>
        ) : (
          <ul className="mt-4 space-y-4">
            {topics.map((t, index) => {
              const value = pct(t.cleared, t.total);
              return (
                <li key={t.topic}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate font-semibold">{t.topic}</span>
                    <span className="shrink-0 text-xs text-[var(--muted)]">
                      <span className="font-semibold text-[var(--ink)]">{value}%</span> cleared · {t.cleared}/
                      {t.total}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${t.topic} progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={value}
                    className="mt-1.5 h-2 overflow-hidden rounded-full border border-[var(--line)] bg-[var(--ivory)]"
                  >
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-700 ease-out"
                      style={{ width: `${value}%`, transitionDelay: `${index * 60}ms` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <details className="mt-4 rounded-lg border border-[var(--line)] bg-[var(--ivory)]/60 px-3 py-2.5 text-xs">
          <summary className="group flex cursor-pointer list-none items-center justify-between gap-2 font-semibold text-[var(--ink)]">
            How this is calculated
            <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)] transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <p className="mt-2 leading-relaxed text-[var(--muted)]">
            The chart and calendar count saved study packs by the day they were created. Topic progress counts
            misconceptions the council has tracked, and marks one cleared after a correct follow-up or Socratic
            rethink. All of it stays in this browser.
          </p>
        </details>
      </div>
    </section>
  );
}

function SummaryTile({
  icon: Icon,
  label,
  value,
  text = false,
}: {
  icon: typeof Layers;
  label: string;
  value: string | number;
  text?: boolean;
}) {
  return (
    <div className="rounded-xl border border-[var(--line)] bg-white p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="ws-label">{label}</p>
        <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--accent-ink)]" aria-hidden />
      </div>
      <p
        className={`mt-1.5 font-semibold text-[var(--ink)] ${
          text ? "truncate text-sm leading-tight" : "font-mono text-xl tabular-nums"
        }`}
        title={typeof value === "string" ? value : undefined}
      >
        {value}
      </p>
    </div>
  );
}
