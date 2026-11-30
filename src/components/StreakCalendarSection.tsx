import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  CalendarDays,
  Check,
  Flame,
  Minus,
  Trophy,
} from 'lucide-react';
import type { ParlorStats } from '../types/games';
import { soundFx } from '../utils/sound';
import {
  buildLast30DaysStreakCalendar,
  formatDuration,
  getEffectiveStreakCount,
  getLocalDateKey,
  STREAK_MILESTONES,
  type StreakCalendarDayCell,
} from '../utils/stats';

interface StreakCalendarSectionProps {
  stats: ParlorStats;
  soundEnabled: boolean;
  onOpenGoalHistory: () => void;
}

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function StreakCalendarSection({
  stats,
  soundEnabled,
  onOpenGoalHistory,
}: StreakCalendarSectionProps) {
  const calendar = useMemo(() => buildLast30DaysStreakCalendar(stats), [stats]);
  const todayKey = getLocalDateKey();
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  const effectiveStreak = getEffectiveStreakCount(stats.dailyStreak);
  const nextMilestone = useMemo(
    () =>
      STREAK_MILESTONES.find((m) => effectiveStreak < m.days) ||
      STREAK_MILESTONES[STREAK_MILESTONES.length - 1],
    [effectiveStreak]
  );

  const selectedCell: StreakCalendarDayCell =
    calendar.days.find((d) => d.dateKey === selectedDateKey) ||
    calendar.days[calendar.days.length - 1];

  const startLabel = `${calendar.days[0]?.monthShort} ${calendar.days[0]?.dayNumber}`;
  const endLabel = `${calendar.days[calendar.days.length - 1]?.monthShort} ${calendar.days[calendar.days.length - 1]?.dayNumber}`;

  return (
    <section
      id="streak-calendar"
      aria-label="30-Day Streak Calendar"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 cols: Full 30-Day Calendar Heatmap */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <CalendarDays className="w-3.5 h-3.5 text-emerald-800" />
                <span className="font-semibold text-emerald-800">
                  Streak Calendar
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {startLabel} – {endLabel} (30 Days)
                </span>
              </div>
              <h2 className="font-display text-xl font-semibold text-slate-900 mt-0.5">
                30-Day Play Consistency Heatmap
              </h2>
            </div>

            <div className="flex items-center gap-3 text-xs font-mono text-slate-600 tabular-nums">
              <span>{calendar.playedCount} played</span>
              <span aria-hidden="true">·</span>
              <span>{calendar.missedCount} missed</span>
              {calendar.milestoneCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 font-semibold">
                    {calendar.milestoneCount}{' '}
                    {calendar.milestoneCount === 1 ? 'milestone' : 'milestones'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {WEEKDAY_HEADERS.map((wd) => (
                <div
                  key={wd}
                  className="text-center text-[11px] font-medium text-slate-500 py-0.5"
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* 7-column aligned 30-day calendar heatmap */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {Array.from({ length: calendar.leadingEmptySlots }).map((_, idx) => (
                <div
                  key={`pad-${idx}`}
                  aria-hidden="true"
                  className="h-11 sm:h-12 rounded-lg border border-transparent"
                />
              ))}

              {calendar.days.map((cell) => {
                const isSelected = selectedCell.dateKey === cell.dateKey;
                const highIntensity =
                  cell.played &&
                  (cell.goalMet ||
                    cell.gamesCompleted >= 2 ||
                    cell.playSeconds >= 300);

                let cellStyle =
                  'bg-[#F6F4EF]/60 border-slate-200 text-slate-400 hover:border-slate-300';
                if (cell.status === 'milestone') {
                  cellStyle =
                    'bg-amber-50 border-amber-300 text-amber-900 hover:border-amber-400';
                } else if (cell.status === 'played') {
                  cellStyle = highIntensity
                    ? 'bg-emerald-800 border-emerald-800 text-white hover:bg-emerald-900'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-950 hover:border-emerald-400';
                } else if (cell.status === 'today_pending') {
                  cellStyle =
                    'bg-[#F6F4EF] border-slate-400 text-slate-900 hover:border-slate-600';
                }

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => {
                      soundFx.click(soundEnabled);
                      setSelectedDateKey(cell.dateKey);
                    }}
                    onMouseEnter={() => setSelectedDateKey(cell.dateKey)}
                    aria-label={`${cell.fullLabel}: ${
                      cell.milestone
                        ? `Milestone ${cell.milestone.title}`
                        : cell.played
                          ? 'Played'
                          : cell.isToday
                            ? 'Today, pending'
                            : 'Missed'
                    }`}
                    aria-pressed={isSelected}
                    className={`h-11 sm:h-12 px-1.5 py-1 rounded-lg border flex flex-col items-center justify-between transition-colors cursor-pointer relative ${cellStyle} ${
                      isSelected ? 'ring-2 ring-slate-900 ring-offset-1' : ''
                    }`}
                  >
                    <div className="w-full flex items-center justify-between text-[10px] font-mono leading-none tabular-nums">
                      <span>{cell.dayNumber}</span>
                      {cell.isToday && (
                        <span
                          className={`text-[9px] font-sans font-semibold ${
                            highIntensity ? 'text-emerald-100' : 'text-emerald-800'
                          }`}
                        >
                          Now
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-center">
                      {cell.status === 'milestone' ? (
                        <Trophy className="w-3.5 h-3.5 text-amber-600" />
                      ) : cell.status === 'played' ? (
                        <Check
                          className={`w-3.5 h-3.5 ${
                            highIntensity ? 'text-white' : 'text-emerald-800'
                          }`}
                        />
                      ) : cell.status === 'today_pending' ? (
                        <Flame className="w-3.5 h-3.5 text-amber-600" />
                      ) : (
                        <Minus className="w-3 h-3 text-slate-300" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Day Inspector + Legend */}
          <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-700 min-w-0">
              <span className="font-semibold text-slate-900">
                {selectedCell.fullLabel}
                {selectedCell.isToday ? ' (Today)' : ''}:
              </span>{' '}
              {selectedCell.milestone ? (
                <span className="text-amber-800 font-medium">
                  Milestone "{selectedCell.milestone.title}" (Day{' '}
                  {selectedCell.milestone.days}) ·{' '}
                  <span className="font-mono tabular-nums">
                    {selectedCell.gamesCompleted} solved ·{' '}
                    {formatDuration(selectedCell.playSeconds)}
                  </span>
                </span>
              ) : selectedCell.played ? (
                <span className="text-emerald-800 font-medium">
                  Played (Day {selectedCell.streakCountOnDay} streak) ·{' '}
                  <span className="font-mono tabular-nums">
                    {selectedCell.gamesCompleted}{' '}
                    {selectedCell.gamesCompleted === 1 ? 'game' : 'games'} ·{' '}
                    {formatDuration(selectedCell.playSeconds)} focus
                  </span>
                </span>
              ) : selectedCell.isToday ? (
                <span className="text-slate-600">
                  Play or complete 1 game today to extend your streak.
                </span>
              ) : (
                <span className="text-slate-500">
                  Missed · No activity recorded on this day.
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#F6F4EF] border border-slate-200 inline-block" />
                Missed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-emerald-50 border border-emerald-300 inline-block" />
                Played
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-emerald-800 border border-emerald-800 inline-block" />
                Goal / High
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-amber-50 border border-amber-300 inline-block" />
                Milestone
              </span>
            </div>
          </div>
        </div>

        {/* Right 5 cols: Consistency Metrics & Streak Milestone Tiers */}
        <div className="lg:col-span-5 lg:border-l lg:border-slate-100 lg:pl-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            {/* 30d Consistency Summary Grid */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-[#F6F4EF] border border-slate-200 rounded-lg px-3 py-2.5">
                <p className="text-[11px] text-slate-500">30d Consistency</p>
                <p className="text-base font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                  {calendar.consistencyPct}%
                </p>
              </div>
              <div className="bg-[#F6F4EF] border border-slate-200 rounded-lg px-3 py-2.5">
                <p className="text-[11px] text-slate-500">Days Played</p>
                <p className="text-base font-mono font-semibold text-emerald-800 tabular-nums mt-0.5">
                  {calendar.playedCount}/30
                </p>
              </div>
              <div className="bg-[#F6F4EF] border border-slate-200 rounded-lg px-3 py-2.5">
                <p className="text-[11px] text-slate-500">Best 30d Run</p>
                <p className="text-base font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                  {calendar.longestRunInWindow}d
                </p>
              </div>
            </div>

            {/* Streak Reward Tiers */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-amber-600" />
                  Streak Milestone Tiers
                </h3>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {stats.dailyStreak.unlockedMilestones.length}/
                  {STREAK_MILESTONES.length} unlocked
                </span>
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {STREAK_MILESTONES.map((milestone) => {
                  const unlocked =
                    stats.dailyStreak.unlockedMilestones.includes(
                      milestone.days
                    );
                  const daysLeft = Math.max(
                    0,
                    milestone.days - effectiveStreak
                  );
                  return (
                    <div
                      key={milestone.days}
                      className="px-3.5 py-2 flex items-center justify-between gap-4 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono font-semibold text-slate-900 tabular-nums w-11 shrink-0">
                          Day {milestone.days}
                        </span>
                        <span className="font-medium text-slate-800 truncate">
                          {milestone.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                        <span className="text-slate-500">
                          +{milestone.bonusPoints} pts
                        </span>
                        <span
                          className={
                            unlocked
                              ? 'text-emerald-800 font-semibold'
                              : 'text-slate-400'
                          }
                        >
                          {unlocked ? 'Unlocked' : `${daysLeft}d left`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-slate-500">
                Next milestone: <strong>{nextMilestone.title}</strong> at{' '}
                <span className="font-mono tabular-nums">
                  {nextMilestone.days}
                </span>{' '}
                days (+{nextMilestone.bonusPoints} bonus pts).
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Track daily goal completion over time
            </span>
            <button
              type="button"
              onClick={onOpenGoalHistory}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
              Daily Goals History
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
