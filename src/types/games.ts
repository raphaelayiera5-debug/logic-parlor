export type GameId =
  | 'hub'
  | 'jigsaw'
  | 'sudoku'
  | 'sliding'
  | 'memory'
  | 'lights'
  | 'numpus'
  | 'tetri'
  | 'sorting'
  | 'traffic'
  | 'drive'
  | 'chess'
  | 'colorlink'
  | 'leaderboards'
  | 'achievements'
  | 'goalhistory';

export type PlayState = 'PLAYING' | 'PAUSED' | 'VICTORY';

export interface JigsawArtwork {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
}

export interface DailyStreakState {
  currentStreak: number;
  bestStreak: number;
  lastPlayedDate: string | null;
  playedDates: string[];
  rewardPoints: number;
  unlockedMilestones: number[];
}

export type DailyGoalType = 'duration' | 'games';

export interface DailyGoalState {
  goalType: DailyGoalType;
  targetValue: number; // minutes if 'duration', game count if 'games'
  progressDate: string;
  todayPlaySeconds: number;
  todayGamesCompleted: number;
  celebratedDate: string | null;
}

export interface DailyGoalHistoryEntry {
  dateKey: string;
  gamesCompleted: number;
  playSeconds: number;
  goalType: DailyGoalType;
  targetValue: number;
  goalMet: boolean;
}

export interface DailyChallengeState {
  dateKey: string;
  completedDate: string | null;
  bonusPointsAwarded: number;
}

export interface ParlorStats {
  playerAlias: string;
  jigsawSolved: number;
  jigsawBestSeconds: Record<number, number>;
  sudokuSolved: number;
  sudokuBestSeconds: Record<string, number>;
  slidingSolved: number;
  slidingTotalMoves: number;
  slidingBestMoves: Record<number, number>;
  sudokuHardSolved: number;
  memorySolved: number;
  memoryBestMoves: Record<string, number>;
  lightsSolved: number;
  lightsBestMoves: Record<number, number>;
  numpusSolved: number;
  numpusBestScore: number;
  tetriGamesPlayed: number;
  tetriBestScore: number;
  sortingSolved: number;
  sortingBestMoves: Record<string, number>;
  trafficSolved: number;
  trafficBestMoves: Record<string, number>;
  driveSolved: number;
  driveBestSeconds: Record<string, number>;
  chessSolved: number;
  chessWinStreak: number;
  chessBestWinStreak: number;
  chessBestMoves: Record<string, number>;
  colorLinkSolved: number;
  colorLinkBestMoves: Record<string, number>;
  dailyChallengeCount: number;
  achievementUnlockedDates: Record<string, string>;
  touredGames: string[];
  dailyStreak: DailyStreakState;
  dailyGoal: DailyGoalState;
  dailyChallenge: DailyChallengeState;
  dailyGoalHistory: Record<string, DailyGoalHistoryEntry>;
}
