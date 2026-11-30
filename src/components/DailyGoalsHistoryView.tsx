import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Flame,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { ParlorStats } from '../types/games';
import { soundFx } from '../utils/sound';
import {
  buildLast30DaysGoalHistory,
  formatDuration,
  getDailyChallengeForDate,
  getLocalDateKey,
  normalizeDailyGoal,
  type GoalHistoryDayPoint,
} from '../utils/stats';

type ChartMetricMode = 'pct' | 'games' | 'minutes';

interface DailyGoalsHistoryViewProps {
  stats: ParlorStats;
  soundEnabled: boolean;
  onBackHub: () => void;
  onPlayDailyChallenge: () => void;
}

export function DailyGoalsHistoryView({
  stats,
  soundEnabled,
  onBackHub,
  onPlayDailyChallenge,
}: DailyGoalsHistoryViewProps) {
  const days = useMemo(() => buildLast30DaysGoalHistory(stats), [stats]);
  const todayGoal = normalizeDailyGoal(stats.dailyGoal);
  const todayKey = getLocalDateKey();
  const dailyChallenge = getDailyChallengeForDate(todayKey);

  const [metric, setMetric] = useState<ChartMetricMode>('pct');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  const selectedDay: GoalHistoryDayPoint =
    days.find((d) => d.dateKey === selectedDateKey) || days[days.length - 1];

  const summary = useMemo(() => {
    const goalsMetCount = days.filter((d) => d.goalMet).length;
    const activeDaysCount = days.filter((d) => d.played).length;
    const totalGames30d = days.reduce((acc, d) => acc + d.gamesCompleted, 0);
    const totalPlaySeconds30d = days.reduce((acc, d) => acc + d.playSeconds, 0);

    // Consecutive goals-met streaks within 30d window
    let bestGoalStreak = 0;
    let running = 0;
    for (const d of days) {
      if (d.goalMet) {
        running += 1;
        bestGoalStreak = Math.max(bestGoalStreak, running);
      } else {
        running = 0;
      }
    }

    // Current goal streak ending today (or yesterday if today isn't done yet)
    let currentGoalStreak = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      if (days[i].goalMet) {
        currentGoalStreak += 1;
      } else if (i === days.length - 1 && !days[i].goalMet) {
        continue;
      } else {
        break;
      }
    }

    // Compare last 7 days vs prior 7 days
    const last7 = days.slice(23, 30);
    const prev7 = days.slice(16, 23);
    const last7Games = last7.reduce((s, d) => s + d.gamesCompleted, 0);
    const prev7Games = prev7.reduce((s, d) => s + d.gamesCompleted, 0);
    const last7GoalsMet = last7.filter((d) => d.goalMet).length;
    const prev7GoalsMet = prev7.filter((d) => d.goalMet).length;

    const totalMinutes = Math.round(totalPlaySeconds30d / 60);
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const focusFormatted = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
    const avgMinutesActiveDay =
      activeDaysCount > 0 ? Math.round(totalMinutes / activeDaysCount) : 0;

    // 4 segments across the 30-day span for trend table
    const segments = [
      { label: 'Days 1–7', slice: days.slice(0, 7) },
      { label: 'Days 8–14', slice: days.slice(7, 14) },
      { label: 'Days 15–21', slice: days.slice(14, 21) },
      { label: 'Days 22–30 (Recent)', slice: days.slice(21, 30) },
    ].map((seg) => {
      const met = seg.slice.filter((d) => d.goalMet).length;
      const active = seg.slice.filter((d) => d.played).length;
      const games = seg.slice.reduce((s, d) => s + d.gamesCompleted, 0);
      const secs = seg.slice.reduce((s, d) => s + d.playSeconds, 0);
      const first = seg.slice[0]?.shortLabel || '';
      const last = seg.slice[seg.slice.length - 1]?.shortLabel || '';
      return {
        label: seg.label,
        rangeLabel: `${first} – ${last}`,
        totalDays: seg.slice.length,
        goalsMet: met,
        activeDays: active,
        games,
        focusSeconds: secs,
        completionRate: Math.round((met / seg.slice.length) * 100),
      };
    });

    return {
      goalsMetCount,
      goalHitRatePct: Math.round((goalsMetCount / 30) * 100),
      activeDaysCount,
      totalGames30d,
      totalPlaySeconds30d,
      focusFormatted,
      avgMinutesActiveDay,
      bestGoalStreak,
      currentGoalStreak,
      last7Games,
      prev7Games,
      gamesDelta: last7Games - prev7Games,
      last7GoalsMet,
      prev7GoalsMet,
      goalsDelta: last7GoalsMet - prev7GoalsMet,
      segments,
    };
  }, [days]);

  // Compute Y-axis ceiling and target reference height for selected metric
  const chartScale = useMemo(() => {
    if (metric === 'pct') {
      const rawMax = Math.max(120, ...days.map((d) => d.progressPct));
      const ceiling = Math.min(200, Math.ceil(rawMax / 25) * 25);
      const targetBottomPct = (100 / ceiling) * 100;
      return {
        ceiling,
        unit: '%',
        ticks: [ceiling, Math.round(ceiling / 2), 0],
        targetValue: 100,
        targetBottomPct,
        showTargetLine: true,
        targetLabel: '100% Target',
      };
    }
    if (metric === 'games') {
      const target =
        todayGoal.goalType === 'games' ? todayGoal.targetValue : null;
      const rawMax = Math.max(
        4,
        target ? target + 1 : 0,
        ...days.map((d) => d.gamesCompleted)
      );
      const ceiling = Math.ceil(rawMax);
      return {
        ceiling,
        unit: 'g',
        ticks: [ceiling, Math.round(ceiling / 2), 0],
        targetValue: target,
        targetBottomPct: target ? Math.min(100, (target / ceiling) * 100) : 0,
        showTargetLine: target !== null,
        targetLabel: target ? `Target (${target}g)` : '',
      };
    }
    const targetMin =
      todayGoal.goalType === 'duration' ? todayGoal.targetValue : null;
    const rawMax = Math.max(
      15,
      targetMin ? targetMin + 5 : 0,
      ...days.map((d) => d.focusMinutes)
    );
    const ceiling = Math.ceil(rawMax / 5) * 5;
    return {
      ceiling,
      unit: 'm',
      ticks: [ceiling, Math.round(ceiling / 2), 0],
      targetValue: targetMin,
      targetBottomPct: targetMin
        ? Math.min(100, (targetMin / ceiling) * 100)
        : 0,
      showTargetLine: targetMin !== null,
      targetLabel: targetMin ? `Target (${targetMin}m)` : '',
    };
  }, [days, metric, todayGoal.goalType, todayGoal.targetValue]);

  const getBarValue = (d: GoalHistoryDayPoint) => {
    if (metric === 'pct') return Math.min(chartScale.ceiling, d.progressPct);
    if (metric === 'games') return d.gamesCompleted;
    return d.focusMinutes;
  };

  const xTickIndices = [0, 7, 14, 21, 29];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <button
            type="button"
            onClick={onBackHub}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Hub
          </button>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <BarChart3 className="w-3.5 h-3.5 text-emerald-800" />
            <span className="font-semibold text-emerald-800">
              30-Day Consistency Analytics
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {days[0]?.shortLabel} – {days[29]?.shortLabel}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mt-0.5">
            Daily Goals History
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Review the last 30 days of daily goal progress, streak continuity,
            and weekly volume trends.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Chart metric selector"
            className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg"
          >
            {(
              [
                { id: 'pct', label: 'Goal %' },
                { id: 'games', label: 'Games' },
                { id: 'minutes', label: 'Minutes' },
              ] as Array<{ id: ChartMetricMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  setMetric(opt.id);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  metric === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>30-Day Goal Rate</span>
            <Target className="w-4 h-4 text-emerald-800" />
          </div>
          <p className="text-2xl font-mono font-semibold text-slate-900 tabular-nums">
            {summary.goalHitRatePct}%
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {summary.goalsMetCount} of 30 days met · {summary.activeDaysCount}{' '}
            active days
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Goal Streak (30d)</span>
            <Flame className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-mono font-semibold text-slate-900 tabular-nums">
            {summary.currentGoalStreak}{' '}
            {summary.currentGoalStreak === 1 ? 'Day' : 'Days'}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            Best 30-day run: {summary.bestGoalStreak}d
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Games Completed (30d)</span>
            {summary.gamesDelta >= 0 ? (
              <TrendingUp className="w-4 h-4 text-emerald-800" />
            ) : (
              <TrendingDown className="w-4 h-4 text-amber-600" />
            )}
          </div>
          <p className="text-2xl font-mono font-semibold text-slate-900 tabular-nums">
            {summary.totalGames30d}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            Last 7d: {summary.last7Games} (
            {summary.gamesDelta >= 0
              ? `+${summary.gamesDelta}`
              : summary.gamesDelta}{' '}
            vs prior 7d)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Focus Time (30d)</span>
            <Clock className="w-4 h-4 text-slate-600" />
          </div>
          <p className="text-2xl font-mono font-semibold text-slate-900 tabular-nums">
            {summary.focusFormatted}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            Avg {summary.avgMinutesActiveDay}m per active day
          </p>
        </div>
      </div>

      {/* Interactive 30-Day Bar Chart Card */}
      <section
        aria-label="30-day daily goal progress bar chart"
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              {metric === 'pct'
                ? 'Daily Goal Completion (%)'
                : metric === 'games'
                  ? 'Daily Games Completed'
                  : 'Daily Focus Minutes'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Hover or tap any day bar to inspect exact progress against that
              day&apos;s target.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-emerald-800 inline-block" />
              Goal Met
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-slate-800 inline-block" />
              Partial Progress
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-slate-200 inline-block" />
              No Activity
            </span>
          </div>
        </div>

        {summary.activeDaysCount === 0 && (
          <div className="px-4 py-3 bg-[#F6F4EF] border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-slate-700">
              No daily progress logged in the past 30 days yet. Play a quick
              puzzle today to chart your first goal bar.
            </span>
            <button
              type="button"
              onClick={onPlayDailyChallenge}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <CalendarCheck2 className="w-3.5 h-3.5" />
              Play {dailyChallenge.meta.name}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Bar Chart Grid */}
        <div className="flex gap-3 items-stretch">
          {/* Y-Axis Labels */}
          <div className="flex flex-col justify-between text-[11px] font-mono text-slate-400 tabular-nums py-1 w-9 text-right shrink-0 h-60">
            {chartScale.ticks.map((tick, idx) => (
              <span key={idx}>
                {tick}
                {chartScale.unit}
              </span>
            ))}
          </div>

          {/* Plot Surface + Bars + X-Axis */}
          <div className="flex-1 min-w-0 space-y-2">
            <div className="relative h-60 border-b border-slate-200">
              {/* Horizontal Gridlines */}
              <div
                aria-hidden="true"
                className="absolute inset-0 flex flex-col justify-between pointer-events-none"
              >
                <div className="border-t border-slate-100 w-full" />
                <div className="border-t border-slate-100 w-full" />
                <div className="w-full" />
              </div>

              {/* Dashed Daily Target Threshold Line */}
              {chartScale.showTargetLine && (
                <div
                  aria-hidden="true"
                  className="absolute left-0 right-0 border-t border-dashed border-emerald-700/70 pointer-events-none z-10 flex justify-end"
                  style={{ bottom: `${chartScale.targetBottomPct}%` }}
                >
                  <span className="-mt-4 pr-1 text-[10px] font-mono font-semibold text-emerald-800 bg-white/90 px-1 rounded">
                    {chartScale.targetLabel}
                  </span>
                </div>
              )}

              {/* 30 Interactive Bars */}
              <div className="relative z-20 h-full grid grid-cols-[repeat(30,minmax(0,1fr))] gap-1 sm:gap-1.5 items-end pt-1">
                {days.map((day) => {
                  const val = getBarValue(day);
                  const heightPct =
                    val > 0
                      ? Math.max(
                          6,
                          Math.min(100, (val / chartScale.ceiling) * 100)
                        )
                      : 0;
                  const isSelected = selectedDay.dateKey === day.dateKey;

                  let barColor = 'bg-slate-200';
                  if (day.goalMet) {
                    barColor = 'bg-emerald-800';
                  } else if (day.played || val > 0) {
                    barColor = 'bg-slate-800';
                  }

                  return (
                    <button
                      key={day.dateKey}
                      type="button"
                      onClick={() => {
                        soundFx.click(soundEnabled);
                        setSelectedDateKey(day.dateKey);
                      }}
                      onMouseEnter={() => setSelectedDateKey(day.dateKey)}
                      aria-label={`${day.fullLabel}: ${day.progressPct}% of goal, ${day.gamesCompleted} games, ${day.focusMinutes} minutes`}
                      aria-pressed={isSelected}
                      className={`h-full flex flex-col justify-end items-center rounded-t cursor-pointer transition-colors group focus-visible:outline-2 focus-visible:outline-emerald-800 ${
                        isSelected
                          ? 'bg-[#F6F4EF]'
                          : 'hover:bg-[#F6F4EF]/60'
                      }`}
                    >
                      <div
                        className={`w-full rounded-t-sm transition-all duration-200 ${barColor} ${
                          isSelected
                            ? 'ring-1 ring-slate-900 ring-offset-1'
                            : ''
                        }`}
                        style={{
                          height: heightPct > 0 ? `${heightPct}%` : '3px',
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* X-Axis Reference Dates */}
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
              {xTickIndices.map((idx) => (
                <span key={idx}>
                  {idx === 29 ? 'Today' : days[idx]?.shortLabel}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Selected Day Breakdown Inspector */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5">
            {selectedDay.goalMet ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-800 shrink-0" />
            ) : (
              <Target className="w-4 h-4 text-slate-400 shrink-0" />
            )}
            <div>
              <span className="font-semibold text-slate-900">
                {selectedDay.fullLabel}
                {selectedDay.isToday ? ' (Today)' : ''}
              </span>
              <span className="text-slate-400 mx-2" aria-hidden="true">
                ·
              </span>
              <span
                className={
                  selectedDay.goalMet
                    ? 'font-semibold text-emerald-800'
                    : selectedDay.played
                      ? 'font-medium text-slate-700'
                      : 'text-slate-500'
                }
              >
                {selectedDay.goalMet
                  ? 'Daily Goal Met'
                  : selectedDay.played
                    ? 'Partial Progress'
                    : 'No Activity'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 font-mono text-slate-600 tabular-nums">
            <span>
              Progress:{' '}
              <strong className="text-slate-900">
                {selectedDay.progressPct}%
              </strong>
            </span>
            <span>
              Games:{' '}
              <strong className="text-slate-900">
                {selectedDay.gamesCompleted}
              </strong>
            </span>
            <span>
              Focus:{' '}
              <strong className="text-slate-900">
                {formatDuration(selectedDay.playSeconds)}
              </strong>
            </span>
            <span>
              Target:{' '}
              <strong className="text-slate-900">
                {selectedDay.goalType === 'duration'
                  ? `${selectedDay.targetValue} min`
                  : `${selectedDay.targetValue} ${
                      selectedDay.targetValue === 1 ? 'game' : 'games'
                    }`}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* Weekly Consistency Breakdown Table */}
      <section
        aria-label="Weekly consistency breakdown"
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Weekly Consistency Breakdown
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Compare multi-week goal completion rates and puzzle volume across
              the last 30 days.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {summary.goalsDelta >= 0
              ? `+${summary.goalsDelta}`
              : summary.goalsDelta}{' '}
            goals met vs prior 7 days
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4 font-medium">Window</th>
                <th className="py-2.5 px-3 font-medium">Date Span</th>
                <th className="py-2.5 px-3 font-medium text-right">
                  Active Days
                </th>
                <th className="py-2.5 px-3 font-medium text-right">
                  Goals Met
                </th>
                <th className="py-2.5 px-3 font-medium text-right">Games</th>
                <th className="py-2.5 px-3 font-medium text-right">
                  Focus Time
                </th>
                <th className="py-2.5 pl-4 font-medium w-44">Goal Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.segments.map((seg) => (
                <tr
                  key={seg.label}
                  className="hover:bg-[#F6F4EF]/50 transition-colors"
                >
                  <td className="py-3 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                    {seg.label}
                  </td>
                  <td className="py-3 px-3 text-slate-500 font-mono tabular-nums whitespace-nowrap">
                    {seg.rangeLabel}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                    {seg.activeDays}/{seg.totalDays}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-semibold text-emerald-800 tabular-nums">
                    {seg.goalsMet}/{seg.totalDays}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                    {seg.games}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                    {formatDuration(seg.focusSeconds)}
                  </td>
                  <td className="py-3 pl-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-2 bg-[#EAE6DC] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-800 transition-all duration-300"
                          style={{ width: `${seg.completionRate}%` }}
                        />
                      </div>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums w-9 text-right">
                        {seg.completionRate}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
