import type {
  DailyChallengeState,
  DailyGoalHistoryEntry,
  DailyGoalState,
  DailyGoalType,
  DailyStreakState,
  GameId,
  ParlorStats,
} from '../types/games';

const STATS_KEY = 'logicparlor_stats_v1';
export const DAILY_STREAK_BASE_POINTS = 25;

export type PlayableChallengeGameId = Exclude<
  GameId,
  'hub' | 'leaderboards' | 'achievements' | 'goalhistory'
>;

export interface DailyChallengeGameInfo {
  id: PlayableChallengeGameId;
  name: string;
  category: string;
  summary: string;
}

export const PLAYABLE_GAME_CATALOG: DailyChallengeGameInfo[] = [
  {
    id: 'chess',
    name: 'Parlor Chess',
    category: 'Classical Strategy',
    summary: 'Checkmate the tactical AI bot or finish a local match.',
  },
  {
    id: 'jigsaw',
    name: 'Interlocking Jigsaw',
    category: 'Spatial Assembly',
    summary: 'Assemble every interlocking puzzle piece onto the canvas.',
  },
  {
    id: 'sudoku',
    name: 'Classic Sudoku',
    category: 'Deduction',
    summary: 'Complete a 9×9 grid with zero row, column, or box conflicts.',
  },
  {
    id: 'sliding',
    name: 'Sliding 15 Puzzle',
    category: 'Sequential Logic',
    summary: 'Restore all numbered tiles into ascending sequential order.',
  },
  {
    id: 'memory',
    name: 'Memory Pattern Recall',
    category: 'Working Memory',
    summary: 'Uncover and match every emblem pair across the card grid.',
  },
  {
    id: 'lights',
    name: 'Lights Out Logic Matrix',
    category: 'Parity Logic',
    summary: 'Extinguish every illuminated amber cell on the matrix.',
  },
  {
    id: 'numpus',
    name: 'Numpus 2048',
    category: 'Number Merge',
    summary: 'Merge matching powers of two until you forge the target tile.',
  },
  {
    id: 'tetri',
    name: 'Tetri Block Stack',
    category: 'Spatial Arcade',
    summary: 'Stack falling polyominoes and clear horizontal lines.',
  },
  {
    id: 'sorting',
    name: 'Token Sorting Problem',
    category: 'Combinatorics',
    summary: 'Group matching color-and-letter tokens cleanly by stack.',
  },
  {
    id: 'traffic',
    name: 'Traffic Jam & Intersection',
    category: 'Vehicle Simulation',
    summary: 'Free the red car from gridlock or clear intersection waves.',
  },
  {
    id: 'drive',
    name: 'Car Racing & Bus Simulation',
    category: 'Driving Simulation',
    summary: 'Win Apex Circuit or complete the Metro bus corridor stops.',
  },
  {
    id: 'colorlink',
    name: 'Color Link',
    category: 'Path Topology',
    summary: 'Link every matching color pair without crossing paths and fill the grid.',
  },
];

export interface StreakMilestone {
  days: number;
  title: string;
  bonusPoints: number;
}

export const STREAK_MILESTONES: StreakMilestone[] = [
  { days: 1, title: 'First Spark', bonusPoints: 25 },
  { days: 3, title: 'Three-Day Focus', bonusPoints: 75 },
  { days: 7, title: 'Weekly Scholar', bonusPoints: 200 },
  { days: 14, title: 'Fortnight Tactician', bonusPoints: 450 },
  { days: 30, title: 'Parlor Grandmaster', bonusPoints: 1000 },
];

const DEFAULT_DAILY_STREAK: DailyStreakState = {
  currentStreak: 0,
  bestStreak: 0,
  lastPlayedDate: null,
  playedDates: [],
  rewardPoints: 0,
  unlockedMilestones: [],
};

function createDefaultDailyGoal(): DailyGoalState {
  return {
    goalType: 'games',
    targetValue: 2,
    progressDate: getLocalDateKey(),
    todayPlaySeconds: 0,
    todayGamesCompleted: 0,
    celebratedDate: null,
  };
}

function createDefaultDailyChallenge(): DailyChallengeState {
  return {
    dateKey: getLocalDateKey(),
    completedDate: null,
    bonusPointsAwarded: 0,
  };
}

const DEFAULT_STATS: ParlorStats = {
  playerAlias: 'You',
  jigsawSolved: 0,
  jigsawBestSeconds: {},
  sudokuSolved: 0,
  sudokuBestSeconds: {},
  slidingSolved: 0,
  slidingTotalMoves: 0,
  slidingBestMoves: {},
  sudokuHardSolved: 0,
  memorySolved: 0,
  memoryBestMoves: {},
  lightsSolved: 0,
  lightsBestMoves: {},
  numpusSolved: 0,
  numpusBestScore: 0,
  tetriGamesPlayed: 0,
  tetriBestScore: 0,
  sortingSolved: 0,
  sortingBestMoves: {},
  trafficSolved: 0,
  trafficBestMoves: {},
  driveSolved: 0,
  driveBestSeconds: {},
  chessSolved: 0,
  chessWinStreak: 0,
  chessBestWinStreak: 0,
  chessBestMoves: {},
  colorLinkSolved: 0,
  colorLinkBestMoves: {},
  dailyChallengeCount: 0,
  achievementUnlockedDates: {},
  touredGames: [],
  dailyStreak: DEFAULT_DAILY_STREAK,
  dailyGoal: createDefaultDailyGoal(),
  dailyChallenge: createDefaultDailyChallenge(),
  dailyGoalHistory: {},
};

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getOffsetDateKey(daysOffset: number, base = new Date()): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setDate(d.getDate() + daysOffset);
  return getLocalDateKey(d);
}

export function getEffectiveStreakCount(streak: DailyStreakState): number {
  if (!streak.lastPlayedDate) return 0;
  const today = getLocalDateKey();
  const yesterday = getOffsetDateKey(-1);
  if (
    streak.lastPlayedDate === today ||
    streak.lastPlayedDate === yesterday
  ) {
    return streak.currentStreak;
  }
  return 0;
}

export function recordDailyGamePlay(prevStreak: DailyStreakState): {
  nextStreak: DailyStreakState;
  justCreditedToday: boolean;
  pointsAwarded: number;
  newMilestone: StreakMilestone | null;
} {
  const today = getLocalDateKey();
  const yesterday = getOffsetDateKey(-1);

  if (prevStreak.lastPlayedDate === today) {
    return {
      nextStreak: prevStreak,
      justCreditedToday: false,
      pointsAwarded: 0,
      newMilestone: null,
    };
  }

  const nextCount =
    prevStreak.lastPlayedDate === yesterday ? prevStreak.currentStreak + 1 : 1;
  const nextBest = Math.max(prevStreak.bestStreak, nextCount);
  const nextPlayedDates = Array.from(
    new Set([...prevStreak.playedDates, today])
  ).slice(-60);

  let pointsAwarded = DAILY_STREAK_BASE_POINTS;
  let newMilestone: StreakMilestone | null = null;
  const nextUnlocked = [...prevStreak.unlockedMilestones];

  for (const milestone of STREAK_MILESTONES) {
    if (
      nextCount >= milestone.days &&
      !nextUnlocked.includes(milestone.days)
    ) {
      nextUnlocked.push(milestone.days);
      pointsAwarded += milestone.bonusPoints;
      newMilestone = milestone;
    }
  }

  return {
    nextStreak: {
      currentStreak: nextCount,
      bestStreak: nextBest,
      lastPlayedDate: today,
      playedDates: nextPlayedDates,
      rewardPoints: prevStreak.rewardPoints + pointsAwarded,
      unlockedMilestones: nextUnlocked,
    },
    justCreditedToday: true,
    pointsAwarded,
    newMilestone,
  };
}

export function normalizeDailyGoal(goal: DailyGoalState): DailyGoalState {
  const today = getLocalDateKey();
  if (goal.progressDate === today) return goal;
  return {
    ...goal,
    progressDate: today,
    todayPlaySeconds: 0,
    todayGamesCompleted: 0,
    celebratedDate: null,
  };
}

export function isDailyGoalMet(goal: DailyGoalState): boolean {
  const current = normalizeDailyGoal(goal);
  if (current.goalType === 'duration') {
    return current.todayPlaySeconds >= current.targetValue * 60;
  }
  return current.todayGamesCompleted >= current.targetValue;
}

export function getDailyChallengeForDate(dateKey = getLocalDateKey()): {
  dateKey: string;
  gameId: PlayableChallengeGameId;
  meta: DailyChallengeGameInfo;
} {
  let hash = 2166136261;
  const seed = `logicparlor-daily-challenge:${dateKey}`;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = (hash >>> 0) % PLAYABLE_GAME_CATALOG.length;
  const meta = PLAYABLE_GAME_CATALOG[index];
  return {
    dateKey,
    gameId: meta.id,
    meta,
  };
}

export function normalizeDailyChallenge(
  challenge?: DailyChallengeState
): DailyChallengeState {
  const today = getLocalDateKey();
  if (challenge && challenge.dateKey === today) {
    return challenge;
  }
  return {
    dateKey: today,
    completedDate: null,
    bonusPointsAwarded: 0,
  };
}

export function applyDailyChallengeCompletion(
  prev: ParlorStats,
  solvedGameId: PlayableChallengeGameId
): {
  nextStreak: DailyStreakState;
  nextChallenge: DailyChallengeState;
  justCompletedChallenge: boolean;
  bonusPoints: number;
  challengeGameName: string;
} {
  const streakRes = recordDailyGamePlay(prev.dailyStreak);
  const todaysPick = getDailyChallengeForDate();
  const currentChallenge = normalizeDailyChallenge(prev.dailyChallenge);

  if (
    solvedGameId === todaysPick.gameId &&
    currentChallenge.completedDate !== todaysPick.dateKey
  ) {
    // Double daily streak points (+25 extra to double the 25 daily streak points to 50)
    const bonusPoints = DAILY_STREAK_BASE_POINTS;
    const nextStreak: DailyStreakState = {
      ...streakRes.nextStreak,
      rewardPoints: streakRes.nextStreak.rewardPoints + bonusPoints,
    };
    const nextChallenge: DailyChallengeState = {
      dateKey: todaysPick.dateKey,
      completedDate: todaysPick.dateKey,
      bonusPointsAwarded: bonusPoints,
    };
    return {
      nextStreak,
      nextChallenge,
      justCompletedChallenge: true,
      bonusPoints,
      challengeGameName: todaysPick.meta.name,
    };
  }

  return {
    nextStreak: streakRes.nextStreak,
    nextChallenge: currentChallenge,
    justCompletedChallenge: false,
    bonusPoints: 0,
    challengeGameName: todaysPick.meta.name,
  };
}

export function syncDailyGoalHistory(
  prevHistory: Record<string, DailyGoalHistoryEntry> | undefined,
  goal: DailyGoalState
): Record<string, DailyGoalHistoryEntry> {
  const normalized = normalizeDailyGoal(goal);
  const cutoffKey = getOffsetDateKey(-90);
  const next: Record<string, DailyGoalHistoryEntry> = {};

  if (prevHistory && typeof prevHistory === 'object') {
    for (const [k, entry] of Object.entries(prevHistory)) {
      if (k >= cutoffKey && entry && typeof entry === 'object') {
        next[k] = entry;
      }
    }
  }

  next[normalized.progressDate] = {
    dateKey: normalized.progressDate,
    gamesCompleted: normalized.todayGamesCompleted,
    playSeconds: normalized.todayPlaySeconds,
    goalType: normalized.goalType,
    targetValue: normalized.targetValue,
    goalMet: isDailyGoalMet(normalized),
  };

  return next;
}

export function loadStats(): ParlorStats {
  const fallbackGoal = createDefaultDailyGoal();
  const fallbackChallenge = createDefaultDailyChallenge();
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) {
      return {
        ...DEFAULT_STATS,
        dailyStreak: { ...DEFAULT_DAILY_STREAK },
        dailyGoal: fallbackGoal,
        dailyChallenge: fallbackChallenge,
        dailyGoalHistory: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<ParlorStats>;
    const hydratedGoal = normalizeDailyGoal({
      ...fallbackGoal,
      ...(parsed.dailyGoal || {}),
    });
    const rawHistory =
      parsed.dailyGoalHistory && typeof parsed.dailyGoalHistory === 'object'
        ? parsed.dailyGoalHistory
        : {};
    // Preserve yesterday's final dailyGoal snapshot if day rolled over before midnight save
    let mergedHistory = { ...rawHistory };
    if (
      parsed.dailyGoal?.progressDate &&
      parsed.dailyGoal.progressDate !== hydratedGoal.progressDate &&
      (parsed.dailyGoal.todayGamesCompleted > 0 ||
        parsed.dailyGoal.todayPlaySeconds > 0)
    ) {
      const oldGoal = parsed.dailyGoal;
      const oldMet =
        oldGoal.goalType === 'duration'
          ? oldGoal.todayPlaySeconds >= oldGoal.targetValue * 60
          : oldGoal.todayGamesCompleted >= oldGoal.targetValue;
      mergedHistory[oldGoal.progressDate] = {
        dateKey: oldGoal.progressDate,
        gamesCompleted: oldGoal.todayGamesCompleted,
        playSeconds: oldGoal.todayPlaySeconds,
        goalType: oldGoal.goalType,
        targetValue: oldGoal.targetValue,
        goalMet: oldMet,
      };
    }
    mergedHistory = syncDailyGoalHistory(mergedHistory, hydratedGoal);

    return {
      ...DEFAULT_STATS,
      ...parsed,
      touredGames: Array.isArray(parsed.touredGames) ? parsed.touredGames : [],
      achievementUnlockedDates:
        parsed.achievementUnlockedDates &&
        typeof parsed.achievementUnlockedDates === 'object'
          ? parsed.achievementUnlockedDates
          : {},
      dailyStreak: {
        ...DEFAULT_DAILY_STREAK,
        ...(parsed.dailyStreak || {}),
      },
      dailyGoal: hydratedGoal,
      dailyChallenge: normalizeDailyChallenge(parsed.dailyChallenge),
      dailyGoalHistory: mergedHistory,
    };
  } catch {
    return {
      ...DEFAULT_STATS,
      dailyStreak: { ...DEFAULT_DAILY_STREAK },
      dailyGoal: fallbackGoal,
      dailyChallenge: fallbackChallenge,
      dailyGoalHistory: {},
    };
  }
}

export function saveStats(next: ParlorStats): void {
  try {
    const synced: ParlorStats = {
      ...next,
      dailyGoalHistory: syncDailyGoalHistory(
        next.dailyGoalHistory,
        next.dailyGoal
      ),
    };
    localStorage.setItem(STATS_KEY, JSON.stringify(synced));
  } catch {
    // Ignore storage restriction errors
  }
}

export function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface GoalHistoryDayPoint {
  dateKey: string;
  shortLabel: string;
  fullLabel: string;
  weekdayShort: string;
  isToday: boolean;
  played: boolean;
  gamesCompleted: number;
  playSeconds: number;
  focusMinutes: number;
  goalType: DailyGoalType;
  targetValue: number;
  progressPct: number;
  goalMet: boolean;
}

export function buildLast30DaysGoalHistory(
  stats: ParlorStats
): GoalHistoryDayPoint[] {
  const todayGoal = normalizeDailyGoal(stats.dailyGoal);
  const todayKey = todayGoal.progressDate;
  const playedSet = new Set(stats.dailyStreak.playedDates);
  const historyMap = stats.dailyGoalHistory || {};
  const baseDate = new Date();

  return Array.from({ length: 30 }, (_, idx) => {
    const offset = idx - 29;
    const d = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate() + offset
    );
    const dateKey = getLocalDateKey(d);
    const isToday = dateKey === todayKey;

    const stored = historyMap[dateKey];
    const gamesCompleted = isToday
      ? todayGoal.todayGamesCompleted
      : stored
        ? stored.gamesCompleted
        : playedSet.has(dateKey)
          ? 1
          : 0;
    const playSeconds = isToday
      ? todayGoal.todayPlaySeconds
      : stored
        ? stored.playSeconds
        : 0;
    const goalType = isToday
      ? todayGoal.goalType
      : stored?.goalType || todayGoal.goalType;
    const targetValue = Math.max(
      1,
      isToday ? todayGoal.targetValue : stored?.targetValue || todayGoal.targetValue
    );

    const rawPct =
      goalType === 'duration'
        ? Math.round((playSeconds / (targetValue * 60)) * 100)
        : Math.round((gamesCompleted / targetValue) * 100);
    const goalMet = isToday
      ? isDailyGoalMet(todayGoal)
      : stored
        ? stored.goalMet
        : false;
    const played =
      playedSet.has(dateKey) || gamesCompleted > 0 || playSeconds > 0;

    return {
      dateKey,
      shortLabel: d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      }),
      fullLabel: d.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      weekdayShort: d.toLocaleDateString(undefined, { weekday: 'short' }),
      isToday,
      played,
      gamesCompleted,
      playSeconds,
      focusMinutes: Number((playSeconds / 60).toFixed(1)),
      goalType,
      targetValue,
      progressPct: Math.max(0, rawPct),
      goalMet,
    };
  });
}

export type StreakCalendarDayStatus =
  | 'milestone'
  | 'played'
  | 'today_pending'
  | 'missed';

export interface StreakCalendarDayCell {
  dateKey: string;
  dayNumber: number;
  monthShort: string;
  fullLabel: string;
  weekdayIndexMon: number; // 0 = Mon .. 6 = Sun
  isToday: boolean;
  played: boolean;
  goalMet: boolean;
  gamesCompleted: number;
  playSeconds: number;
  streakCountOnDay: number;
  milestone: StreakMilestone | null;
  status: StreakCalendarDayStatus;
}

export function buildLast30DaysStreakCalendar(stats: ParlorStats): {
  days: StreakCalendarDayCell[];
  leadingEmptySlots: number;
  playedCount: number;
  missedCount: number;
  milestoneCount: number;
  longestRunInWindow: number;
  consistencyPct: number;
} {
  const todayGoal = normalizeDailyGoal(stats.dailyGoal);
  const todayKey = todayGoal.progressDate;
  const playedDatesSorted = Array.from(
    new Set(stats.dailyStreak.playedDates)
  ).sort();

  // Compute historical streak length and milestone hits across all played dates
  const streakOnDate = new Map<string, number>();
  const milestoneOnDate = new Map<string, StreakMilestone>();
  const milestoneByDays = new Map(STREAK_MILESTONES.map((m) => [m.days, m]));

  let running = 0;
  let prevDateKey: string | null = null;
  for (const dateKey of playedDatesSorted) {
    if (prevDateKey) {
      const [py, pm, pd] = prevDateKey.split('-').map(Number);
      const prevPlusOne = getLocalDateKey(new Date(py, pm - 1, pd + 1));
      running = prevPlusOne === dateKey ? running + 1 : 1;
    } else {
      running = 1;
    }
    streakOnDate.set(dateKey, running);
    const hit = milestoneByDays.get(running);
    if (hit) {
      milestoneOnDate.set(dateKey, hit);
    }
    prevDateKey = dateKey;
  }

  const playedSet = new Set(playedDatesSorted);
  const historyMap = stats.dailyGoalHistory || {};
  const baseDate = new Date();

  const days: StreakCalendarDayCell[] = Array.from({ length: 30 }, (_, idx) => {
    const offset = idx - 29;
    const d = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate() + offset
    );
    const dateKey = getLocalDateKey(d);
    const isToday = dateKey === todayKey;
    const played = playedSet.has(dateKey);
    const stored = historyMap[dateKey];
    const gamesCompleted = isToday
      ? todayGoal.todayGamesCompleted
      : stored
        ? stored.gamesCompleted
        : played
          ? 1
          : 0;
    const playSeconds = isToday
      ? todayGoal.todayPlaySeconds
      : stored
        ? stored.playSeconds
        : 0;
    const goalMet = isToday
      ? isDailyGoalMet(todayGoal)
      : stored
        ? stored.goalMet
        : false;
    const milestone = milestoneOnDate.get(dateKey) ?? null;
    const streakCountOnDay = streakOnDate.get(dateKey) ?? 0;

    let status: StreakCalendarDayStatus = 'missed';
    if (milestone) {
      status = 'milestone';
    } else if (played) {
      status = 'played';
    } else if (isToday) {
      status = 'today_pending';
    }

    // Convert JS Sun=0..Sat=6 -> Mon=0..Sun=6
    const weekdayIndexMon = (d.getDay() + 6) % 7;

    return {
      dateKey,
      dayNumber: d.getDate(),
      monthShort: d.toLocaleDateString(undefined, { month: 'short' }),
      fullLabel: d.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      weekdayIndexMon,
      isToday,
      played,
      goalMet,
      gamesCompleted,
      playSeconds,
      streakCountOnDay,
      milestone,
      status,
    };
  });

  const leadingEmptySlots = days[0]?.weekdayIndexMon ?? 0;
  const playedCount = days.filter((d) => d.played).length;
  const missedCount = days.filter((d) => d.status === 'missed').length;
  const milestoneCount = days.filter((d) => d.status === 'milestone').length;

  let longestRunInWindow = 0;
  let currentRun = 0;
  for (const cell of days) {
    if (cell.played) {
      currentRun += 1;
      longestRunInWindow = Math.max(longestRunInWindow, currentRun);
    } else {
      currentRun = 0;
    }
  }

  return {
    days,
    leadingEmptySlots,
    playedCount,
    missedCount,
    milestoneCount,
    longestRunInWindow,
    consistencyPct: Math.round((playedCount / 30) * 100),
  };
}

