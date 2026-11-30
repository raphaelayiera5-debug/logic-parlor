import type { GameId, ParlorStats } from '../types/games';
import {
  formatDuration,
  getEffectiveStreakCount,
  getLocalDateKey,
} from './stats';

export type LeaderboardGameId = Exclude<
  GameId,
  'hub' | 'leaderboards' | 'achievements' | 'goalhistory'
>;
export type LeaderboardTimeframe = 'daily' | 'all-time';
export type MetricKind = 'seconds' | 'moves' | 'points';

export interface LeaderboardBracket {
  id: string;
  label: string;
}

export interface LeaderboardGameConfig {
  id: LeaderboardGameId;
  name: string;
  category: string;
  metricLabel: string;
  metricKind: MetricKind;
  higherIsBetter: boolean;
  defaultBracket: string;
  brackets: LeaderboardBracket[];
  getUserBest: (stats: ParlorStats, bracket: string) => number | undefined;
  getUserSolvedCount: (stats: ParlorStats) => number;
}

export interface LeaderboardEntry {
  id: string;
  rank: number;
  name: string;
  region: string;
  score: number;
  streakDays: number;
  gamesCompleted: number;
  recordedLabel: string;
  isCurrentUser: boolean;
}

export interface LeaderboardResult {
  config: LeaderboardGameConfig;
  bracket: string;
  timeframe: LeaderboardTimeframe;
  rows: LeaderboardEntry[];
  userEntry: LeaderboardEntry | null;
  userAllTimeBest: number | undefined;
}

const COMMUNITY_PLAYERS: Array<{ name: string; region: string }> = [
  { name: 'Kenji Takahashi', region: 'JP' },
  { name: 'Clara Lindqvist', region: 'SE' },
  { name: 'Mateo Alvarez', region: 'ES' },
  { name: 'Elena Rostova', region: 'DE' },
  { name: 'Soren Bergstrom', region: 'NO' },
  { name: 'Priya Nair', region: 'SG' },
  { name: 'Lucas Moreau', region: 'FR' },
  { name: 'Hana Kim', region: 'KR' },
  { name: 'Owen Gallagher', region: 'UK' },
  { name: 'Nadia Haddad', region: 'CA' },
  { name: 'Toby Van Dijk', region: 'NL' },
  { name: 'Mei-Ling Zhou', region: 'TW' },
  { name: 'Jonas Weber', region: 'CH' },
  { name: 'Aisha Patel', region: 'US' },
  { name: 'Rafael Costa', region: 'BR' },
  { name: 'Freja Nielsen', region: 'DK' },
  { name: 'David Okafor', region: 'UK' },
  { name: 'Sofia Rossi', region: 'IT' },
  { name: 'Liam Chen', region: 'AU' },
  { name: 'Mina Park', region: 'KR' },
  { name: 'Arthur Pendelton', region: 'US' },
  { name: 'Klara Novak', region: 'CZ' },
  { name: 'Victor Hugo', region: 'FR' },
  { name: 'Yuki Sato', region: 'JP' },
];

export const LEADERBOARD_GAMES: LeaderboardGameConfig[] = [
  {
    id: 'chess',
    name: 'Parlor Chess',
    category: 'Classical Strategy',
    metricLabel: 'Fastest Checkmate',
    metricKind: 'moves',
    higherIsBetter: false,
    defaultBracket: 'medium',
    brackets: [
      { id: 'easy', label: 'vs Bot Easy' },
      { id: 'medium', label: 'vs Bot Medium' },
      { id: 'hard', label: 'vs Bot Hard' },
      { id: '2p', label: '2-Player' },
    ],
    getUserBest: (stats, bracket) => stats.chessBestMoves[bracket],
    getUserSolvedCount: (stats) => stats.chessSolved,
  },
  {
    id: 'sudoku',
    name: 'Classic Sudoku',
    category: 'Deduction',
    metricLabel: 'Fastest Solve',
    metricKind: 'seconds',
    higherIsBetter: false,
    defaultBracket: 'medium',
    brackets: [
      { id: 'easy', label: 'Easy' },
      { id: 'medium', label: 'Medium' },
      { id: 'hard', label: 'Hard' },
    ],
    getUserBest: (stats, bracket) => stats.sudokuBestSeconds[bracket],
    getUserSolvedCount: (stats) => stats.sudokuSolved,
  },
  {
    id: 'jigsaw',
    name: 'Interlocking Jigsaw',
    category: 'Spatial Assembly',
    metricLabel: 'Fastest Solve',
    metricKind: 'seconds',
    higherIsBetter: false,
    defaultBracket: '4',
    brackets: [
      { id: '3', label: '3×3' },
      { id: '4', label: '4×4' },
      { id: '5', label: '5×5' },
    ],
    getUserBest: (stats, bracket) => stats.jigsawBestSeconds[Number(bracket)],
    getUserSolvedCount: (stats) => stats.jigsawSolved,
  },
  {
    id: 'drive',
    name: 'Car Racing & Bus Sim',
    category: 'Driving Simulation',
    metricLabel: 'Fastest Finish',
    metricKind: 'seconds',
    higherIsBetter: false,
    defaultBracket: 'medium',
    brackets: [
      { id: 'easy', label: 'Easy' },
      { id: 'medium', label: 'Medium' },
      { id: 'hard', label: 'Hard' },
    ],
    getUserBest: (stats, bracket) => stats.driveBestSeconds[bracket],
    getUserSolvedCount: (stats) => stats.driveSolved,
  },
  {
    id: 'traffic',
    name: 'Traffic Jam & Signal',
    category: 'Vehicle Simulation',
    metricLabel: 'Fewest Moves',
    metricKind: 'moves',
    higherIsBetter: false,
    defaultBracket: 'medium',
    brackets: [
      { id: 'easy', label: 'Easy' },
      { id: 'medium', label: 'Medium' },
      { id: 'hard', label: 'Hard' },
    ],
    getUserBest: (stats, bracket) => stats.trafficBestMoves[bracket],
    getUserSolvedCount: (stats) => stats.trafficSolved,
  },
  {
    id: 'numpus',
    name: 'Numpus 2048',
    category: 'Number Merge',
    metricLabel: 'High Score',
    metricKind: 'points',
    higherIsBetter: true,
    defaultBracket: 'standard',
    brackets: [{ id: 'standard', label: 'All Tiers' }],
    getUserBest: (stats) =>
      stats.numpusBestScore > 0 ? stats.numpusBestScore : undefined,
    getUserSolvedCount: (stats) => stats.numpusSolved,
  },
  {
    id: 'tetri',
    name: 'Tetri Block Stack',
    category: 'Spatial Arcade',
    metricLabel: 'High Score',
    metricKind: 'points',
    higherIsBetter: true,
    defaultBracket: 'standard',
    brackets: [{ id: 'standard', label: 'All Speeds' }],
    getUserBest: (stats) =>
      stats.tetriBestScore > 0 ? stats.tetriBestScore : undefined,
    getUserSolvedCount: (stats) => stats.tetriGamesPlayed,
  },
  {
    id: 'sliding',
    name: 'Sliding 15 Puzzle',
    category: 'Sequential Logic',
    metricLabel: 'Fewest Moves',
    metricKind: 'moves',
    higherIsBetter: false,
    defaultBracket: '4',
    brackets: [
      { id: '3', label: '3×3 Easy' },
      { id: '4', label: '4×4 Medium' },
      { id: '5', label: '5×5 Hard' },
    ],
    getUserBest: (stats, bracket) => stats.slidingBestMoves[Number(bracket)],
    getUserSolvedCount: (stats) => stats.slidingSolved,
  },
  {
    id: 'sorting',
    name: 'Token Sorting Problem',
    category: 'Combinatorics',
    metricLabel: 'Fewest Moves',
    metricKind: 'moves',
    higherIsBetter: false,
    defaultBracket: 'medium',
    brackets: [
      { id: 'easy', label: 'Easy' },
      { id: 'medium', label: 'Medium' },
      { id: 'hard', label: 'Hard' },
    ],
    getUserBest: (stats, bracket) => stats.sortingBestMoves[bracket],
    getUserSolvedCount: (stats) => stats.sortingSolved,
  },
  {
    id: 'memory',
    name: 'Memory Pattern Recall',
    category: 'Working Memory',
    metricLabel: 'Fewest Moves',
    metricKind: 'moves',
    higherIsBetter: false,
    defaultBracket: '5x4',
    brackets: [
      { id: '4x4', label: '4×4 Easy' },
      { id: '5x4', label: '5×4 Medium' },
      { id: '6x4', label: '6×4 Hard' },
    ],
    getUserBest: (stats, bracket) => stats.memoryBestMoves[bracket],
    getUserSolvedCount: (stats) => stats.memorySolved,
  },
  {
    id: 'lights',
    name: 'Lights Out Matrix',
    category: 'Parity Logic',
    metricLabel: 'Fewest Moves',
    metricKind: 'moves',
    higherIsBetter: false,
    defaultBracket: '5',
    brackets: [
      { id: '4', label: '4×4' },
      { id: '5', label: '5×5' },
      { id: '6', label: '6×6' },
    ],
    getUserBest: (stats, bracket) => stats.lightsBestMoves[Number(bracket)],
    getUserSolvedCount: (stats) => stats.lightsSolved,
  },
  {
    id: 'colorlink',
    name: 'Color Link',
    category: 'Path Topology',
    metricLabel: 'Fewest Moves',
    metricKind: 'moves',
    higherIsBetter: false,
    defaultBracket: 'medium',
    brackets: [
      { id: 'easy', label: '5×5 Easy' },
      { id: 'medium', label: '6×6 Medium' },
      { id: 'hard', label: '7×7 Hard' },
    ],
    getUserBest: (stats, bracket) => stats.colorLinkBestMoves[bracket],
    getUserSolvedCount: (stats) => stats.colorLinkSolved,
  },
];

export function formatLeaderboardMetric(
  value: number,
  kind: MetricKind
): string {
  if (kind === 'seconds') return formatDuration(value);
  if (kind === 'moves') return `${value.toLocaleString()} moves`;
  return `${value.toLocaleString()} pts`;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr: string): () => number {
  let state = hashSeed(seedStr) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getBaselineRange(
  gameId: LeaderboardGameId,
  bracket: string,
  timeframe: LeaderboardTimeframe
): { start: number; step: number } {
  const dailyOffset = timeframe === 'daily' ? 1 : 0;

  switch (gameId) {
    case 'chess':
      if (bracket === 'easy') {
        return { start: 13 + dailyOffset * 3, step: 2.2 };
      }
      if (bracket === 'hard') {
        return { start: 22 + dailyOffset * 4, step: 3.1 };
      }
      if (bracket === '2p') {
        return { start: 15 + dailyOffset * 2, step: 2.5 };
      }
      return { start: 18 + dailyOffset * 3, step: 2.6 };
    case 'sudoku':
      if (bracket === 'easy') {
        return { start: 78 + dailyOffset * 18, step: 14 };
      }
      if (bracket === 'hard') {
        return { start: 195 + dailyOffset * 32, step: 28 };
      }
      return { start: 124 + dailyOffset * 24, step: 19 };
    case 'jigsaw':
      if (bracket === '3') return { start: 24 + dailyOffset * 6, step: 5 };
      if (bracket === '5') return { start: 96 + dailyOffset * 18, step: 14 };
      return { start: 52 + dailyOffset * 10, step: 9 };
    case 'drive':
      if (bracket === 'easy') return { start: 44 + dailyOffset * 5, step: 4 };
      if (bracket === 'hard') return { start: 84 + dailyOffset * 8, step: 7 };
      return { start: 62 + dailyOffset * 6, step: 5 };
    case 'traffic':
      if (bracket === 'easy') return { start: 9 + dailyOffset * 2, step: 2 };
      if (bracket === 'hard') return { start: 26 + dailyOffset * 3, step: 3.5 };
      return { start: 16 + dailyOffset * 2, step: 2.5 };
    case 'numpus':
      return timeframe === 'daily'
        ? { start: 14800, step: 1150 }
        : { start: 26400, step: 1850 };
    case 'tetri':
      return timeframe === 'daily'
        ? { start: 6400, step: 520 }
        : { start: 14200, step: 1100 };
    case 'sliding':
      if (bracket === '3') return { start: 14 + dailyOffset * 3, step: 2.4 };
      if (bracket === '5') return { start: 92 + dailyOffset * 14, step: 11 };
      return { start: 44 + dailyOffset * 8, step: 6 };
    case 'sorting':
      if (bracket === 'easy') return { start: 18 + dailyOffset * 2, step: 2 };
      if (bracket === 'hard') return { start: 42 + dailyOffset * 5, step: 4 };
      return { start: 29 + dailyOffset * 3, step: 3 };
    case 'memory':
      if (bracket === '4x4') return { start: 10 + dailyOffset * 2, step: 1.4 };
      if (bracket === '6x4') return { start: 18 + dailyOffset * 3, step: 2.2 };
      return { start: 13 + dailyOffset * 2, step: 1.8 };
    case 'lights':
      if (bracket === '4') return { start: 5 + dailyOffset * 1, step: 1.2 };
      if (bracket === '6') return { start: 13 + dailyOffset * 2, step: 2 };
      return { start: 9 + dailyOffset * 2, step: 1.6 };
    case 'colorlink':
      if (bracket === 'easy') return { start: 6 + dailyOffset * 1, step: 1.2 };
      if (bracket === 'hard') return { start: 12 + dailyOffset * 2, step: 1.8 };
      return { start: 9 + dailyOffset * 1, step: 1.4 };
  }
}

export function getLeaderboardForGame(
  gameId: LeaderboardGameId,
  bracket: string,
  timeframe: LeaderboardTimeframe,
  stats: ParlorStats
): LeaderboardResult {
  const config =
    LEADERBOARD_GAMES.find((g) => g.id === gameId) || LEADERBOARD_GAMES[0];
  const todayKey = getLocalDateKey();
  const seed = `${gameId}:${bracket}:${timeframe}:${
    timeframe === 'daily' ? todayKey : 'all-time'
  }`;
  const rng = createRng(seed);

  // Pick 10 distinct community players deterministically
  const pool = [...COMMUNITY_PLAYERS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, 10);

  const { start, step } = getBaselineRange(gameId, bracket, timeframe);
  const dailyTimeLabels = [
    '14m ago',
    '38m ago',
    '1h ago',
    '2h ago',
    '3h ago',
    '4h ago',
    '6h ago',
    '8h ago',
    '11h ago',
    '14h ago',
  ];
  const allTimeLabels = [
    'Nov 28',
    'Nov 24',
    'Nov 19',
    'Nov 15',
    'Nov 11',
    'Nov 06',
    'Oct 29',
    'Oct 22',
    'Oct 14',
    'Oct 03',
  ];

  const entries: LeaderboardEntry[] = chosen.map((player, idx) => {
    const jitter = Math.floor(rng() * Math.max(1, Math.round(step * 0.7)));
    const rawScore = config.higherIsBetter
      ? Math.max(100, Math.round(start - idx * step - jitter))
      : Math.max(1, Math.round(start + idx * step + jitter));

    const streakDays =
      timeframe === 'daily'
        ? Math.max(1, Math.floor(rng() * 14) + 1)
        : Math.max(5, Math.floor(rng() * 42) + 6);

    const gamesCompleted =
      timeframe === 'daily'
        ? Math.floor(rng() * 24) + 4
        : Math.floor(rng() * 180) + 25;

    return {
      id: `npc-${gameId}-${idx}`,
      rank: idx + 1,
      name: player.name,
      region: player.region,
      score: rawScore,
      streakDays,
      gamesCompleted,
      recordedLabel:
        timeframe === 'daily' ? dailyTimeLabels[idx] : allTimeLabels[idx],
      isCurrentUser: false,
    };
  });

  const userAllTimeBest = config.getUserBest(stats, bracket);
  const playedToday = stats.dailyStreak.lastPlayedDate === todayKey;
  const shouldInsertUser =
    userAllTimeBest !== undefined &&
    (timeframe === 'all-time' || playedToday);

  if (shouldInsertUser && userAllTimeBest !== undefined) {
    entries.push({
      id: 'current-user',
      rank: 0,
      name: (stats.playerAlias || 'You').trim() || 'You',
      region: 'You',
      score: userAllTimeBest,
      streakDays: getEffectiveStreakCount(stats.dailyStreak),
      gamesCompleted: config.getUserSolvedCount(stats),
      recordedLabel: timeframe === 'daily' ? 'Today' : 'Personal Best',
      isCurrentUser: true,
    });
  }

  entries.sort((a, b) => {
    if (a.score !== b.score) {
      return config.higherIsBetter ? b.score - a.score : a.score - b.score;
    }
    if (a.isCurrentUser !== b.isCurrentUser) {
      return a.isCurrentUser ? -1 : 1;
    }
    return b.gamesCompleted - a.gamesCompleted;
  });

  const ranked = entries.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));

  const userEntry = ranked.find((e) => e.isCurrentUser) || null;

  return {
    config,
    bracket,
    timeframe,
    rows: ranked,
    userEntry,
    userAllTimeBest,
  };
}

export function computeOverallStandings(
  timeframe: LeaderboardTimeframe,
  stats: ParlorStats
): {
  entries: Array<{
    rank: number;
    name: string;
    region: string;
    points: number;
    gamesSolved: number;
    streakDays: number;
    isCurrentUser: boolean;
  }>;
  userRank: number;
  userPoints: number;
} {
  const todayKey = getLocalDateKey();
  const rng = createRng(
    `overall:${timeframe}:${timeframe === 'daily' ? todayKey : 'all-time'}`
  );

  const userSolvedTotal =
    stats.chessSolved +
    stats.jigsawSolved +
    stats.sudokuSolved +
    stats.slidingSolved +
    stats.memorySolved +
    stats.lightsSolved +
    stats.numpusSolved +
    stats.tetriGamesPlayed +
    stats.sortingSolved +
    stats.trafficSolved +
    stats.driveSolved;

  const userPoints =
    timeframe === 'daily'
      ? stats.dailyGoal.todayGamesCompleted * 120 +
        (stats.dailyStreak.lastPlayedDate === todayKey ? 50 : 0)
      : stats.dailyStreak.rewardPoints + userSolvedTotal * 45;

  const baseTop = timeframe === 'daily' ? 920 : 4850;
  const step = timeframe === 'daily' ? 85 : 410;

  const pool = [...COMMUNITY_PLAYERS].slice(0, 9);
  const rows = pool.map((p, idx) => {
    const jitter = Math.floor(rng() * Math.round(step * 0.45));
    return {
      rank: idx + 1,
      name: p.name,
      region: p.region,
      points: Math.max(100, baseTop - idx * step - jitter),
      gamesSolved:
        timeframe === 'daily'
          ? Math.max(2, 9 - idx)
          : Math.max(18, 128 - idx * 11),
      streakDays:
        timeframe === 'daily'
          ? Math.max(1, Math.floor(rng() * 14) + 2)
          : Math.max(7, 45 - idx * 4),
      isCurrentUser: false,
    };
  });

  rows.push({
    rank: 0,
    name: (stats.playerAlias || 'You').trim() || 'You',
    region: 'You',
    points: userPoints,
    gamesSolved:
      timeframe === 'daily' ? stats.dailyGoal.todayGamesCompleted : userSolvedTotal,
    streakDays: getEffectiveStreakCount(stats.dailyStreak),
    isCurrentUser: true,
  });

  rows.sort((a, b) => {
    if (a.points !== b.points) return b.points - a.points;
    return a.isCurrentUser ? -1 : 1;
  });

  const ranked = rows.map((r, idx) => ({ ...r, rank: idx + 1 }));
  const me = ranked.find((r) => r.isCurrentUser)!;

  return {
    entries: ranked,
    userRank: me.rank,
    userPoints: me.points,
  };
}
