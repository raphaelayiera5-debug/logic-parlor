import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Edit3,
  Globe,
  Trophy,
} from 'lucide-react';
import type { GameId, ParlorStats } from '../types/games';
import {
  computeOverallStandings,
  formatLeaderboardMetric,
  getLeaderboardForGame,
  LEADERBOARD_GAMES,
  type LeaderboardGameId,
  type LeaderboardTimeframe,
} from '../utils/leaderboards';
import { soundFx } from '../utils/sound';
import { getEffectiveStreakCount } from '../utils/stats';

interface GlobalLeaderboardsViewProps {
  stats: ParlorStats;
  soundEnabled: boolean;
  onUpdateAlias: (nextAlias: string) => void;
  onPlayGame: (gameId: GameId) => void;
}

export function GlobalLeaderboardsView({
  stats,
  soundEnabled,
  onUpdateAlias,
  onPlayGame,
}: GlobalLeaderboardsViewProps) {
  const [timeframe, setTimeframe] = useState<LeaderboardTimeframe>('daily');
  const [selectedGameId, setSelectedGameId] = useState<
    'overview' | LeaderboardGameId
  >('overview');
  const [selectedBrackets, setSelectedBrackets] = useState<
    Record<string, string>
  >(() => {
    const map: Record<string, string> = {};
    for (const g of LEADERBOARD_GAMES) {
      map[g.id] = g.defaultBracket;
    }
    return map;
  });

  const [editingAlias, setEditingAlias] = useState(false);
  const [aliasDraft, setAliasDraft] = useState(stats.playerAlias || 'You');

  const overall = useMemo(
    () => computeOverallStandings(timeframe, stats),
    [stats, timeframe]
  );

  const allGameSummaries = useMemo(() => {
    return LEADERBOARD_GAMES.map((config) => {
      const bracket = selectedBrackets[config.id] || config.defaultBracket;
      return getLeaderboardForGame(config.id, bracket, timeframe, stats);
    });
  }, [selectedBrackets, stats, timeframe]);

  const gamesQualifiedCount = useMemo(
    () =>
      allGameSummaries.filter((s) => s.userAllTimeBest !== undefined).length,
    [allGameSummaries]
  );

  const bestRankAchieved = useMemo(() => {
    const ranks = allGameSummaries
      .map((s) => s.userEntry?.rank)
      .filter((r): r is number => r !== undefined);
    return ranks.length > 0 ? Math.min(...ranks) : null;
  }, [allGameSummaries]);

  const activeGameResult = useMemo(() => {
    if (selectedGameId === 'overview') return null;
    const config =
      LEADERBOARD_GAMES.find((g) => g.id === selectedGameId) ||
      LEADERBOARD_GAMES[0];
    const bracket = selectedBrackets[config.id] || config.defaultBracket;
    return getLeaderboardForGame(config.id, bracket, timeframe, stats);
  }, [selectedBrackets, selectedGameId, stats, timeframe]);

  const handleSaveAlias = () => {
    soundFx.click(soundEnabled);
    const cleaned = aliasDraft.trim().slice(0, 22) || 'You';
    setAliasDraft(cleaned);
    onUpdateAlias(cleaned);
    setEditingAlias(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Globe className="w-3.5 h-3.5 text-emerald-800" />
            <span>Global Standings</span>
            <span aria-hidden="true">·</span>
            <span>All 11 Parlor Games</span>
          </div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
            Global Leaderboards
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Compare your personal best times, fewest-move clears, and high
            scores against daily and all-time rankings across the parlor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Player Alias Inline Editor */}
          {editingAlias ? (
            <div className="flex items-center gap-1.5 bg-[#F6F4EF] border border-slate-200 rounded-lg p-1">
              <input
                type="text"
                value={aliasDraft}
                maxLength={22}
                onChange={(e) => setAliasDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveAlias();
                  if (e.key === 'Escape') setEditingAlias(false);
                }}
                aria-label="Your leaderboard display name"
                className="w-36 px-2.5 py-1 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded focus-visible:outline-2 focus-visible:outline-emerald-800"
              />
              <button
                type="button"
                onClick={handleSaveAlias}
                className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded cursor-pointer flex items-center gap-1"
              >
                <Check className="w-3 h-3" />
                Save
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundFx.click(soundEnabled);
                setAliasDraft(stats.playerAlias || 'You');
                setEditingAlias(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5 text-slate-500" />
              Name: <strong className="text-slate-900">{stats.playerAlias || 'You'}</strong>
            </button>
          )}

          {/* Timeframe Toggle */}
          <div
            role="group"
            aria-label="Leaderboard timeframe"
            className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg"
          >
            {(
              [
                { id: 'daily', label: 'Daily Top' },
                { id: 'all-time', label: 'All-Time' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundFx.click(soundEnabled);
                  setTimeframe(item.id);
                }}
                aria-pressed={timeframe === item.id}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  timeframe === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Player Global Summary Strip */}
      <section
        aria-label="Your global standing summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
          <p className="text-xs text-slate-500">
            {timeframe === 'daily' ? 'Daily Global Rank' : 'All-Time Global Rank'}
          </p>
          <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-1">
            #{overall.userRank}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {overall.userPoints.toLocaleString()} parlor pts
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
          <p className="text-xs text-slate-500">Games Ranked</p>
          <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-1">
            {gamesQualifiedCount} / {LEADERBOARD_GAMES.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Active categories with records
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
          <p className="text-xs text-slate-500">Peak Game Rank</p>
          <p className="font-mono text-xl font-semibold text-emerald-800 tabular-nums mt-1">
            {bestRankAchieved !== null ? `#${bestRankAchieved}` : '—'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {bestRankAchieved !== null
              ? 'Highest board standing'
              : 'Win a game to qualify'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
          <p className="text-xs text-slate-500">Current Streak</p>
          <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-1">
            {getEffectiveStreakCount(stats.dailyStreak)} days
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Best streak: {stats.dailyStreak.bestStreak}d
          </p>
        </div>
      </section>

      {/* Game Selector Bar */}
      <div className="flex items-center gap-1.5 flex-wrap pb-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => {
            soundFx.click(soundEnabled);
            setSelectedGameId('overview');
          }}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            selectedGameId === 'overview'
              ? 'bg-emerald-800 text-white'
              : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
          }`}
        >
          All Games Summary
        </button>
        {LEADERBOARD_GAMES.map((game) => (
          <button
            key={game.id}
            type="button"
            onClick={() => {
              soundFx.click(soundEnabled);
              setSelectedGameId(game.id);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              selectedGameId === game.id
                ? 'bg-emerald-800 text-white'
                : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
            }`}
          >
            {game.name}
          </button>
        ))}
      </div>

      {/* Overview Mode: Overall Standings + 11 Game Cards */}
      {selectedGameId === 'overview' && (
        <div className="space-y-6">
          {/* Overall Parlor Points Leaderboard */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-4 h-4 text-amber-600" />
                <h2 className="font-display text-base font-semibold text-slate-900">
                  {timeframe === 'daily'
                    ? "Today's Overall Parlor Leaders"
                    : 'All-Time Overall Parlor Champions'}
                </h2>
              </div>
              <span className="text-xs text-slate-500">
                Combined points across solved puzzles, wins, and daily streaks
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 bg-[#F6F4EF]/50">
                    <th className="py-2.5 px-5 w-16">Rank</th>
                    <th className="py-2.5 px-4">Player</th>
                    <th className="py-2.5 px-4 text-right">Games</th>
                    <th className="py-2.5 px-4 text-right">Streak</th>
                    <th className="py-2.5 px-5 text-right">Parlor Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {overall.entries.map((row) => (
                    <tr
                      key={`${row.name}-${row.rank}`}
                      className={
                        row.isCurrentUser
                          ? 'bg-emerald-50/75 text-slate-900 font-semibold'
                          : 'text-slate-700 hover:bg-[#F6F4EF]/40'
                      }
                    >
                      <td className="py-2.5 px-5 font-mono tabular-nums text-slate-500">
                        {String(row.rank).padStart(2, '0')}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-900">{row.name}</span>
                          <span className="text-[11px] text-slate-400">
                            · {row.region}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {row.gamesSolved}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {row.streakDays}d
                      </td>
                      <td className="py-2.5 px-5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {row.points.toLocaleString()} pts
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Individual Game Leader Cards */}
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {allGameSummaries.map((summary) => {
              const leader = summary.rows[0];
              const runnerUp = summary.rows[1];
              const third = summary.rows[2];

              return (
                <article
                  key={summary.config.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span>{summary.config.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{summary.config.metricLabel}</span>
                        </div>
                        <h3 className="font-display text-base font-semibold text-slate-900 mt-0.5">
                          {summary.config.name}
                        </h3>
                      </div>

                      {summary.config.brackets.length > 1 && (
                        <select
                          aria-label={`${summary.config.name} bracket`}
                          value={summary.bracket}
                          onChange={(e) => {
                            soundFx.click(soundEnabled);
                            setSelectedBrackets((prev) => ({
                              ...prev,
                              [summary.config.id]: e.target.value,
                            }));
                          }}
                          className="text-[11px] font-medium text-slate-700 bg-[#F6F4EF] border border-slate-200 rounded-md px-2 py-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-800"
                        >
                          {summary.config.brackets.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {/* Top 3 Preview */}
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-[#F6F4EF]/45">
                      {[leader, runnerUp, third].map((entry) => (
                        <div
                          key={entry.id}
                          className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                            entry.isCurrentUser
                              ? 'bg-emerald-50 font-semibold text-slate-900'
                              : 'text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                              #{entry.rank}
                            </span>
                            <span className="truncate">{entry.name}</span>
                          </div>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                            {formatLeaderboardMetric(
                              entry.score,
                              summary.config.metricKind
                            )}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* User's Personal Standing */}
                    <div className="text-xs text-slate-600 flex items-center justify-between gap-2 pt-1">
                      <span>Your Best</span>
                      {summary.userAllTimeBest !== undefined ? (
                        <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                          {formatLeaderboardMetric(
                            summary.userAllTimeBest,
                            summary.config.metricKind
                          )}
                          {summary.userEntry
                            ? ` · #${summary.userEntry.rank}`
                            : ''}
                        </span>
                      ) : (
                        <span className="text-slate-400">Not recorded yet</span>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.click(soundEnabled);
                        setSelectedGameId(summary.config.id);
                      }}
                      className="text-xs font-medium text-emerald-800 hover:text-emerald-900 cursor-pointer whitespace-nowrap"
                    >
                      View Top 10
                    </button>
                    <button
                      type="button"
                      onClick={() => onPlayGame(summary.config.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Play
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      )}

      {/* Detailed Top 10 Leaderboard for Selected Game */}
      {activeGameResult && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Award className="w-3.5 h-3.5 text-emerald-800" />
                <span>{activeGameResult.config.category}</span>
                <span aria-hidden="true">·</span>
                <span>{activeGameResult.config.metricLabel}</span>
              </div>
              <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
                {activeGameResult.config.name} —{' '}
                {timeframe === 'daily' ? 'Daily Standings' : 'All-Time Records'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {activeGameResult.config.brackets.length > 1 && (
                <div
                  role="group"
                  aria-label="Difficulty or grid filter"
                  className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg"
                >
                  {activeGameResult.config.brackets.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        soundFx.click(soundEnabled);
                        setSelectedBrackets((prev) => ({
                          ...prev,
                          [activeGameResult.config.id]: b.id,
                        }));
                      }}
                      aria-pressed={activeGameResult.bracket === b.id}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        activeGameResult.bracket === b.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => onPlayGame(activeGameResult.config.id)}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Play {activeGameResult.config.name}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {!activeGameResult.userEntry && (
            <div className="px-5 py-3 bg-[#F6F4EF]/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700">
              <span>
                {activeGameResult.userAllTimeBest !== undefined &&
                timeframe === 'daily'
                  ? `Your All-Time best is ${formatLeaderboardMetric(
                      activeGameResult.userAllTimeBest,
                      activeGameResult.config.metricKind
                    )}. Complete a game today to post a Daily entry.`
                  : `You haven't recorded a score in ${activeGameResult.config.name} (${
                      activeGameResult.config.brackets.find(
                        (b) => b.id === activeGameResult.bracket
                      )?.label || activeGameResult.bracket
                    }) yet.`}
              </span>
              <button
                type="button"
                onClick={() => onPlayGame(activeGameResult.config.id)}
                className="font-semibold text-emerald-800 hover:text-emerald-900 cursor-pointer whitespace-nowrap"
              >
                Play to Qualify →
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 bg-[#F6F4EF]/50">
                  <th className="py-3 px-5 w-16">Rank</th>
                  <th className="py-3 px-4">Player</th>
                  <th className="py-3 px-4 text-right">
                    {activeGameResult.config.metricLabel}
                  </th>
                  <th className="py-3 px-4 text-right">Streak</th>
                  <th className="py-3 px-4 text-right">Solved</th>
                  <th className="py-3 px-5 text-right">Recorded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {activeGameResult.rows.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      row.isCurrentUser
                        ? 'bg-emerald-50/80 text-slate-900 font-semibold'
                        : 'text-slate-700 hover:bg-[#F6F4EF]/40'
                    }
                  >
                    <td className="py-3 px-5 font-mono tabular-nums text-slate-500">
                      {String(row.rank).padStart(2, '0')}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-900">{row.name}</span>
                        <span className="text-[11px] text-slate-400">
                          · {row.region}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatLeaderboardMetric(
                        row.score,
                        activeGameResult.config.metricKind
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {row.streakDays}d
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {row.gamesCompleted}
                    </td>
                    <td className="py-3 px-5 text-right text-slate-500">
                      {row.recordedLabel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
