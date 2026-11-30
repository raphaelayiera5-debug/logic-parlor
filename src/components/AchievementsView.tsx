import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Box,
  CheckCircle2,
  Crown,
  ListChecks,
  Lock,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { GameId, ParlorStats } from '../types/games';
import {
  evaluateAchievements,
  TIER_META,
  type AchievementTier,
  type TrophySculptKind,
} from '../utils/achievements';
import { soundFx } from '../utils/sound';
import { TrophyRoom3D } from './TrophyRoom3D';

interface AchievementsViewProps {
  stats: ParlorStats;
  soundEnabled: boolean;
  initialViewMode?: 'gallery3d' | 'list';
  initialSelectedId?: string;
  onPlayGame: (gameId: GameId) => void;
  onBackHub: () => void;
}

function TrophyBadgeIcon({
  kind,
  unlocked,
  tier,
}: {
  kind: TrophySculptKind;
  unlocked: boolean;
  tier: AchievementTier;
}) {
  const colorClass = !unlocked
    ? 'text-slate-400'
    : tier === 'gold'
      ? 'text-amber-600'
      : tier === 'grandmaster'
        ? 'text-emerald-700'
        : tier === 'silver'
          ? 'text-slate-700'
          : 'text-amber-700';

  if (kind === 'crown') {
    return <Crown className={`w-5 h-5 ${colorClass}`} />;
  }
  if (kind === 'chalice') {
    return <Trophy className={`w-5 h-5 ${colorClass}`} />;
  }
  if (kind === 'wheel') {
    return <Award className={`w-5 h-5 ${colorClass}`} />;
  }
  return <Sparkles className={`w-5 h-5 ${colorClass}`} />;
}

export function AchievementsView({
  stats,
  soundEnabled,
  initialViewMode = 'gallery3d',
  initialSelectedId,
  onPlayGame,
  onBackHub,
}: AchievementsViewProps) {
  const summary = useMemo(() => evaluateAchievements(stats), [stats]);
  const [viewMode, setViewMode] = useState<'gallery3d' | 'list'>(
    initialViewMode
  );
  const [selectedId, setSelectedId] = useState<string>(
    () =>
      initialSelectedId ||
      summary.items.find((a) => a.unlocked)?.id ||
      summary.items[0]?.id ||
      'first_victory'
  );
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'unlocked' | 'locked'
  >('all');
  const [tierFilter, setTierFilter] = useState<'all' | AchievementTier>('all');

  const filteredItems = useMemo(() => {
    return summary.items.filter((item) => {
      if (statusFilter === 'unlocked' && !item.unlocked) return false;
      if (statusFilter === 'locked' && item.unlocked) return false;
      if (tierFilter !== 'all' && item.tier !== tierFilter) return false;
      return true;
    });
  }, [statusFilter, summary.items, tierFilter]);

  return (
    <div className="space-y-5">
      {/* Header & Mode Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Trophy className="w-3.5 h-3.5 text-amber-600" />
            <span className="font-semibold text-emerald-800">
              Achievements &amp; Trophy Room
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {summary.unlockedCount}/{summary.totalCount} Badges Earned (
              {summary.completionPct}%)
            </span>
          </div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 mt-0.5">
            Parlor Trophy Hall
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Track milestones across every puzzle and simulation, and inspect
            each sculpted trophy in the interactive 3D gallery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* KPI Snapshot Strip */}
          <div className="hidden sm:flex items-center gap-4 px-3.5 py-2 bg-[#F6F4EF] border border-slate-200 rounded-lg text-xs font-mono tabular-nums">
            <div>
              <span className="text-slate-500">Sliding Moves </span>
              <strong className="text-slate-900">
                {stats.slidingTotalMoves}
              </strong>
            </div>
            <span className="text-slate-300" aria-hidden="true">
              |
            </span>
            <div>
              <span className="text-slate-500">Chess Best Streak </span>
              <strong className="text-emerald-800">
                {stats.chessBestWinStreak}
              </strong>
            </div>
          </div>

          {/* 3D Gallery / Milestone List Switcher */}
          <div
            role="group"
            aria-label="Achievements display mode"
            className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg"
          >
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                setViewMode('gallery3d');
              }}
              aria-pressed={viewMode === 'gallery3d'}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'gallery3d'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Box className="w-3.5 h-3.5 text-emerald-800" />
              3D Trophy Room
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                setViewMode('list');
              }}
              aria-pressed={viewMode === 'list'}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5 text-slate-700" />
              Milestone Checklist
            </button>
          </div>

          <button
            type="button"
            onClick={onBackHub}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer whitespace-nowrap"
          >
            Back to Hub
          </button>
        </div>
      </div>

      {/* Interactive Three.js 3D Trophy Room */}
      {viewMode === 'gallery3d' && (
        <TrophyRoom3D
          achievements={summary.items}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onPlayGame={onPlayGame}
          soundEnabled={soundEnabled}
        />
      )}

      {/* Structured Milestone Checklist View */}
      {viewMode === 'list' && (
        <div className="space-y-4">
          {/* Tier Progress Summary & Filters */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: `All (${summary.totalCount})` },
                  {
                    id: 'unlocked',
                    label: `Earned (${summary.unlockedCount})`,
                  },
                  {
                    id: 'locked',
                    label: `In Progress (${summary.totalCount - summary.unlockedCount})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundFx.click(soundEnabled);
                    setStatusFilter(tab.id);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-emerald-800 text-white border-emerald-800'
                      : 'bg-[#F6F4EF] text-slate-700 border-slate-200 hover:bg-[#EAE6DC]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Tiers' },
                  { id: 'bronze', label: 'Bronze' },
                  { id: 'silver', label: 'Silver' },
                  { id: 'gold', label: 'Gold' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    soundFx.click(soundEnabled);
                    setTierFilter(t.id);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    tierFilter === t.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Achievement Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.map((ach) => {
              const tierInfo = TIER_META[ach.tier];
              return (
                <article
                  key={ach.id}
                  className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                    ach.unlocked
                      ? 'bg-white border-emerald-300'
                      : 'bg-white/85 border-slate-200'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                            ach.unlocked
                              ? `${tierInfo.badgeBgClass} ${tierInfo.badgeBorderClass}`
                              : 'bg-[#F6F4EF] border-slate-200'
                          }`}
                        >
                          <TrophyBadgeIcon
                            kind={ach.sculptKind}
                            unlocked={ach.unlocked}
                            tier={ach.tier}
                          />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 text-[11px] font-mono">
                            <span
                              className={`font-semibold ${
                                ach.unlocked
                                  ? tierInfo.badgeTextClass
                                  : 'text-slate-500'
                              }`}
                            >
                              {tierInfo.label}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="text-slate-500">
                              {ach.gameLabel}
                            </span>
                          </div>
                          <h2 className="font-display text-base font-semibold text-slate-900 leading-snug">
                            {ach.title}
                          </h2>
                        </div>
                      </div>

                      {ach.unlocked ? (
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                          aria-label="Unlocked"
                        />
                      ) : (
                        <Lock
                          className="w-4 h-4 text-slate-400 shrink-0 mt-0.5"
                          aria-label="Locked"
                        />
                      )}
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {ach.description}
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mb-1.5">
                        <span
                          className={
                            ach.unlocked
                              ? 'text-emerald-800 font-semibold'
                              : 'text-slate-500'
                          }
                        >
                          {ach.unlocked
                            ? ach.unlockedDate
                              ? `Earned ${ach.unlockedDate}`
                              : 'Unlocked'
                            : `${ach.pct}% complete`}
                        </span>
                        <span className="text-slate-700 font-semibold">
                          {ach.current} / {ach.target} {ach.unit}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[#EAE6DC] rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            ach.unlocked ? 'bg-emerald-700' : 'bg-slate-700'
                          }`}
                          style={{ width: `${ach.pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.click(soundEnabled);
                          setSelectedId(ach.id);
                          setViewMode('gallery3d');
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Box className="w-3.5 h-3.5 text-emerald-800" />
                        Inspect in 3D
                      </button>

                      {ach.gameId !== 'hub' && (
                        <button
                          type="button"
                          onClick={() => onPlayGame(ach.gameId)}
                          className="flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:text-emerald-900 cursor-pointer whitespace-nowrap"
                        >
                          Play
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
