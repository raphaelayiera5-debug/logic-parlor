import type { GameId, ParlorStats } from '../types/games';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'grandmaster';
export type TrophySculptKind = 'chalice' | 'crown' | 'wheel' | 'prism';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  tier: AchievementTier;
  sculptKind: TrophySculptKind;
  gameId: GameId;
  gameLabel: string;
  target: number;
  unit: string;
  getCurrent: (stats: ParlorStats) => number;
}

export interface EvaluatedAchievement extends AchievementDefinition {
  current: number;
  pct: number;
  unlocked: boolean;
  unlockedDate: string | null;
}

export interface AchievementsSummary {
  items: EvaluatedAchievement[];
  unlockedCount: number;
  totalCount: number;
  completionPct: number;
  byTier: Record<AchievementTier, { unlocked: number; total: number }>;
}

export function getTotalGamesCompleted(stats: ParlorStats): number {
  return (
    stats.jigsawSolved +
    stats.sudokuSolved +
    stats.slidingSolved +
    stats.memorySolved +
    stats.lightsSolved +
    stats.numpusSolved +
    stats.tetriGamesPlayed +
    stats.sortingSolved +
    stats.trafficSolved +
    stats.driveSolved +
    stats.chessSolved +
    stats.colorLinkSolved
  );
}

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    id: 'first_victory',
    title: 'Parlor Initiate',
    description: 'Complete your first puzzle, match, or driving run in LogicParlor.',
    tier: 'bronze',
    sculptKind: 'chalice',
    gameId: 'hub',
    gameLabel: 'Any Game',
    target: 1,
    unit: 'win',
    getCurrent: (stats) => getTotalGamesCompleted(stats),
  },
  {
    id: 'sliding_100_moves',
    title: 'Kinetic Tactician',
    description: 'Make 100 total moves across Sliding 15 puzzles.',
    tier: 'silver',
    sculptKind: 'prism',
    gameId: 'sliding',
    gameLabel: 'Sliding 15',
    target: 100,
    unit: 'moves',
    getCurrent: (stats) => stats.slidingTotalMoves,
  },
  {
    id: 'chess_first_win',
    title: 'Opening Gambit',
    description: 'Claim your first checkmate victory in Parlor Chess.',
    tier: 'bronze',
    sculptKind: 'crown',
    gameId: 'chess',
    gameLabel: 'Parlor Chess',
    target: 1,
    unit: 'win',
    getCurrent: (stats) => stats.chessSolved,
  },
  {
    id: 'chess_streak_3',
    title: 'Royal Hat-Trick',
    description: 'Achieve 3 wins in a row in Parlor Chess.',
    tier: 'gold',
    sculptKind: 'crown',
    gameId: 'chess',
    gameLabel: 'Parlor Chess',
    target: 3,
    unit: 'streak',
    getCurrent: (stats) => stats.chessBestWinStreak,
  },
  {
    id: 'sudoku_architect',
    title: 'Grid Architect',
    description: 'Solve 3 Classic 9×9 Sudoku boards.',
    tier: 'silver',
    sculptKind: 'prism',
    gameId: 'sudoku',
    gameLabel: 'Classic Sudoku',
    target: 3,
    unit: 'boards',
    getCurrent: (stats) => stats.sudokuSolved,
  },
  {
    id: 'sudoku_hard_master',
    title: 'Master Deductive',
    description: 'Solve a Hard difficulty Classic Sudoku puzzle.',
    tier: 'gold',
    sculptKind: 'prism',
    gameId: 'sudoku',
    gameLabel: 'Classic Sudoku',
    target: 1,
    unit: 'hard',
    getCurrent: (stats) => stats.sudokuHardSolved,
  },
  {
    id: 'jigsaw_curator',
    title: 'Curator of Pieces',
    description: 'Assemble 3 Interlocking Jigsaw illustrations.',
    tier: 'silver',
    sculptKind: 'chalice',
    gameId: 'jigsaw',
    gameLabel: 'Interlocking Jigsaw',
    target: 3,
    unit: 'boards',
    getCurrent: (stats) => stats.jigsawSolved,
  },
  {
    id: 'recall_and_lights',
    title: 'Signal & Recall',
    description: 'Clear 3 combined boards across Memory Recall and Lights Out.',
    tier: 'bronze',
    sculptKind: 'prism',
    gameId: 'memory',
    gameLabel: 'Memory & Lights',
    target: 3,
    unit: 'clears',
    getCurrent: (stats) => stats.memorySolved + stats.lightsSolved,
  },
  {
    id: 'numpus_2048',
    title: 'Power Forger',
    description: 'Reach a score of 2,048 or higher in Numpus 2048.',
    tier: 'gold',
    sculptKind: 'chalice',
    gameId: 'numpus',
    gameLabel: 'Numpus 2048',
    target: 2048,
    unit: 'pts',
    getCurrent: (stats) => stats.numpusBestScore,
  },
  {
    id: 'tetri_1500',
    title: 'Stack Virtuoso',
    description: 'Score 1,500 points in a round of Tetri Block Stack.',
    tier: 'silver',
    sculptKind: 'prism',
    gameId: 'tetri',
    gameLabel: 'Tetri Block Stack',
    target: 1500,
    unit: 'pts',
    getCurrent: (stats) => stats.tetriBestScore,
  },
  {
    id: 'sorting_alchemist',
    title: 'Token Alchemist',
    description: 'Solve 2 Token Sorting challenges with clean stacks.',
    tier: 'bronze',
    sculptKind: 'chalice',
    gameId: 'sorting',
    gameLabel: 'Token Sorting',
    target: 2,
    unit: 'boards',
    getCurrent: (stats) => stats.sortingSolved,
  },
  {
    id: 'traffic_dispatcher',
    title: 'Gridlock Breaker',
    description: 'Clear 3 Traffic Jam & Intersection simulations.',
    tier: 'silver',
    sculptKind: 'wheel',
    gameId: 'traffic',
    gameLabel: 'Traffic & Signal',
    target: 3,
    unit: 'clears',
    getCurrent: (stats) => stats.trafficSolved,
  },
  {
    id: 'drive_champion',
    title: 'Apex & Transit Ace',
    description: 'Complete 2 Apex Circuit races or Metro Bus corridor runs.',
    tier: 'silver',
    sculptKind: 'wheel',
    gameId: 'drive',
    gameLabel: 'Car & Bus Sim',
    target: 2,
    unit: 'runs',
    getCurrent: (stats) => stats.driveSolved,
  },
  {
    id: 'daily_challenger',
    title: 'Double Streak Hunter',
    description: 'Complete a featured Daily Challenge for 2× streak points.',
    tier: 'gold',
    sculptKind: 'crown',
    gameId: 'hub',
    gameLabel: 'Daily Challenge',
    target: 1,
    unit: 'challenge',
    getCurrent: (stats) =>
      Math.max(
        stats.dailyChallengeCount,
        stats.dailyChallenge.completedDate ? 1 : 0
      ),
  },
  {
    id: 'colorlink_weaver',
    title: 'Spectrum Weaver',
    description: 'Complete 2 full-coverage Color Link puzzles.',
    tier: 'silver',
    sculptKind: 'prism',
    gameId: 'colorlink',
    gameLabel: 'Color Link',
    target: 2,
    unit: 'boards',
    getCurrent: (stats) => stats.colorLinkSolved,
  },
];

export const TIER_META: Record<
  AchievementTier,
  {
    label: string;
    badgeTextClass: string;
    badgeBgClass: string;
    badgeBorderClass: string;
    barClass: string;
    accentHex: number;
  }
> = {
  bronze: {
    label: 'Bronze',
    badgeTextClass: 'text-amber-900',
    badgeBgClass: 'bg-amber-50',
    badgeBorderClass: 'border-amber-200',
    barClass: 'bg-amber-700',
    accentHex: 0xb87333,
  },
  silver: {
    label: 'Silver',
    badgeTextClass: 'text-slate-800',
    badgeBgClass: 'bg-slate-100',
    badgeBorderClass: 'border-slate-300',
    barClass: 'bg-slate-700',
    accentHex: 0xc8d2dc,
  },
  gold: {
    label: 'Gold',
    badgeTextClass: 'text-yellow-900',
    badgeBgClass: 'bg-yellow-50',
    badgeBorderClass: 'border-yellow-300',
    barClass: 'bg-amber-500',
    accentHex: 0xe6b84c,
  },
  grandmaster: {
    label: 'Emerald',
    badgeTextClass: 'text-emerald-900',
    badgeBgClass: 'bg-emerald-50',
    badgeBorderClass: 'border-emerald-300',
    barClass: 'bg-emerald-800',
    accentHex: 0x10b981,
  },
};

export function evaluateAchievements(stats: ParlorStats): AchievementsSummary {
  const byTier: Record<AchievementTier, { unlocked: number; total: number }> = {
    bronze: { unlocked: 0, total: 0 },
    silver: { unlocked: 0, total: 0 },
    gold: { unlocked: 0, total: 0 },
    grandmaster: { unlocked: 0, total: 0 },
  };

  let unlockedCount = 0;
  const items: EvaluatedAchievement[] = ACHIEVEMENT_DEFINITIONS.map((def) => {
    const rawCurrent = Math.max(0, def.getCurrent(stats));
    const current = Math.min(def.target, rawCurrent);
    const pct = Math.min(
      100,
      Math.round((current / Math.max(1, def.target)) * 100)
    );
    const unlockedDate = stats.achievementUnlockedDates[def.id] ?? null;
    const unlocked = rawCurrent >= def.target || unlockedDate !== null;

    byTier[def.tier].total += 1;
    if (unlocked) {
      byTier[def.tier].unlocked += 1;
      unlockedCount += 1;
    }

    return {
      ...def,
      current: unlocked ? def.target : current,
      pct: unlocked ? 100 : pct,
      unlocked,
      unlockedDate,
    };
  });

  const totalCount = items.length;
  const completionPct = Math.round(
    (unlockedCount / Math.max(1, totalCount)) * 100
  );

  return {
    items,
    unlockedCount,
    totalCount,
    completionPct,
    byTier,
  };
}
