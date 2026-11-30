import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  Award,
  BarChart3,
  Blocks,
  Box,
  CalendarCheck2,
  Car,
  Check,
  Clock,
  Compass,
  Crown,
  Flag,
  Flame,
  Grid3X3,
  Hash,
  Layers,
  LayoutGrid,
  Lightbulb,
  Lock,
  Moon,
  Puzzle,
  Route,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Target,
  Trophy,
  Users,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AchievementsView } from './components/AchievementsView';
import { DailyGoalsHistoryView } from './components/DailyGoalsHistoryView';
import { GlobalLeaderboardsView } from './components/GlobalLeaderboardsView';
import { GoalCelebrationModal } from './components/GoalCelebrationModal';
import type { PlayableGameId } from './components/HowToPlayModal';
import { QuickStartTour } from './components/QuickStartTour';
import { SoundSettingsPanel } from './components/SoundSettingsPanel';
import { StreakCalendarSection } from './components/StreakCalendarSection';
import { ChessGame } from './games/ChessGame';
import { ColorLinkGame } from './games/ColorLinkGame';
import { DriveSimGame } from './games/DriveSimGame';
import { JigsawGame, JIGSAW_ARTWORKS } from './games/JigsawGame';
import { LightsOutGame } from './games/LightsOutGame';
import { MemoryGame } from './games/MemoryGame';
import { NumpusGame } from './games/NumpusGame';
import { SlidingPuzzleGame } from './games/SlidingPuzzleGame';
import { SortingGame } from './games/SortingGame';
import { SudokuGame } from './games/SudokuGame';
import { TetriGame } from './games/TetriGame';
import { TrafficJamGame } from './games/TrafficJamGame';
import type { DailyGoalType, GameId, ParlorStats } from './types/games';
import {
  ACHIEVEMENT_DEFINITIONS,
  evaluateAchievements,
  TIER_META,
} from './utils/achievements';
import {
  loadSoundSettings,
  setSoundSettings,
  soundFx,
  type SoundSettings,
} from './utils/sound';
import {
  applyDailyChallengeCompletion,
  DAILY_STREAK_BASE_POINTS,
  formatDuration,
  getDailyChallengeForDate,
  getEffectiveStreakCount,
  getLocalDateKey,
  isDailyGoalMet,
  loadStats,
  normalizeDailyChallenge,
  normalizeDailyGoal,
  recordDailyGamePlay,
  saveStats,
} from './utils/stats';

const MULTIPLAYER_GAMES: Array<{
  id: 'chess' | 'memory' | 'drive';
  name: string;
  modeLabel: string;
}> = [
  { id: 'chess', name: 'Parlor Chess', modeLabel: '2P Pass & Play' },
  { id: 'memory', name: 'Memory Pattern Cards', modeLabel: '2P Duel' },
  { id: 'drive', name: 'Apex Circuit Racing', modeLabel: '2P Split-Keyboard' },
];

export default function App() {
  const [activeGame, setActiveGame] = useState<GameId>('hub');
  const [soundSettings, setSoundSettingsState] = useState<SoundSettings>(() =>
    loadSoundSettings()
  );
  const [showSoundSettings, setShowSoundSettings] = useState(false);
  const [gameNight, setGameNight] = useState(false);
  const [stats, setStats] = useState<ParlorStats>(() => loadStats());
  const [showGoalEditor, setShowGoalEditor] = useState(false);
  const [showGoalCelebration, setShowGoalCelebration] = useState(false);
  const [streakNotice, setStreakNotice] = useState<string | null>(null);
  const [activeTourGame, setActiveTourGame] = useState<PlayableGameId | null>(
    null
  );
  const [focusedAchievementId, setFocusedAchievementId] = useState<
    string | undefined
  >(undefined);
  const gameContainerRef = useRef<HTMLDivElement | null>(null);
  const soundControlRef = useRef<HTMLDivElement | null>(null);

  const soundEnabled = soundSettings.masterEnabled;
  const anyChannelActive =
    soundSettings.masterEnabled &&
    ((soundSettings.interactionEnabled && soundSettings.interactionVolume > 0) ||
      (soundSettings.victoryEnabled && soundSettings.victoryVolume > 0));
  const partialSoundActive =
    soundSettings.masterEnabled &&
    anyChannelActive &&
    (!(soundSettings.interactionEnabled && soundSettings.interactionVolume > 0) ||
      !(soundSettings.victoryEnabled && soundSettings.victoryVolume > 0));

  const handleUpdateSoundSettings = useCallback((next: SoundSettings) => {
    const saved = setSoundSettings(next);
    setSoundSettingsState(saved);
  }, []);

  const handleToggleGlobalSound = useCallback(() => {
    setSoundSettingsState((prev) => {
      const nextMaster = !prev.masterEnabled;
      const next: SoundSettings = {
        ...prev,
        masterEnabled: nextMaster,
        interactionEnabled:
          nextMaster && !prev.interactionEnabled && !prev.victoryEnabled
            ? true
            : prev.interactionEnabled,
        victoryEnabled:
          nextMaster && !prev.interactionEnabled && !prev.victoryEnabled
            ? true
            : prev.victoryEnabled,
      };
      const saved = setSoundSettings(next);
      if (nextMaster && saved.interactionEnabled && saved.interactionVolume > 0) {
        soundFx.previewInteraction(saved.interactionVolume);
      }
      return saved;
    });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('game-night', gameNight);
    return () => {
      document.documentElement.classList.remove('game-night');
    };
  }, [gameNight]);

  const totalSolved = useMemo(
    () =>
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
      stats.colorLinkSolved,
    [stats]
  );

  const todayKey = getLocalDateKey();
  const playedToday = stats.dailyStreak.lastPlayedDate === todayKey;
  const effectiveStreak = getEffectiveStreakCount(stats.dailyStreak);
  const dailyChallenge = getDailyChallengeForDate(todayKey);
  const normalizedDailyChallenge = normalizeDailyChallenge(
    stats.dailyChallenge
  );
  const dailyChallengeCompleted =
    normalizedDailyChallenge.completedDate === todayKey;
  const prevChallengeCompletedRef = useRef<string | null>(
    normalizedDailyChallenge.completedDate
  );

  useEffect(() => {
    if (
      normalizedDailyChallenge.completedDate === todayKey &&
      prevChallengeCompletedRef.current !== todayKey
    ) {
      prevChallengeCompletedRef.current = todayKey;
      setStreakNotice(
        `Daily Challenge Complete (${dailyChallenge.meta.name})! Earned +${DAILY_STREAK_BASE_POINTS} bonus points — 2× daily streak points (${DAILY_STREAK_BASE_POINTS * 2} pts today).`
      );
    }
  }, [
    dailyChallenge.meta.name,
    normalizedDailyChallenge.completedDate,
    todayKey,
  ]);

  const achievementsSummary = useMemo(
    () => evaluateAchievements(stats),
    [stats]
  );

  // Detect and stamp newly earned achievement unlock dates
  useEffect(() => {
    const newlyUnlocked = ACHIEVEMENT_DEFINITIONS.filter(
      (def) =>
        def.getCurrent(stats) >= def.target &&
        !stats.achievementUnlockedDates[def.id]
    );
    if (newlyUnlocked.length === 0) return;

    const unlockDate = getLocalDateKey();
    setStats((prev) => {
      const nextDates = { ...prev.achievementUnlockedDates };
      let added = false;
      for (const item of newlyUnlocked) {
        if (!nextDates[item.id]) {
          nextDates[item.id] = unlockDate;
          added = true;
        }
      }
      if (!added) return prev;
      const updated: ParlorStats = {
        ...prev,
        achievementUnlockedDates: nextDates,
      };
      saveStats(updated);
      return updated;
    });

    soundFx.victory(soundEnabled);
    setStreakNotice(
      newlyUnlocked.length === 1
        ? `Achievement Unlocked: "${newlyUnlocked[0].title}" — inspect your new trophy in the Trophy Gallery.`
        : `Unlocked ${newlyUnlocked.length} new Achievements including "${newlyUnlocked[0].title}"!`
    );
  }, [stats, soundEnabled]);

  useEffect(() => {
    if (!streakNotice) return;
    const timer = setTimeout(() => setStreakNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [streakNotice]);

  // Track active play duration while inside any game
  useEffect(() => {
    if (
      activeGame === 'hub' ||
      activeGame === 'leaderboards' ||
      activeGame === 'achievements' ||
      activeGame === 'goalhistory'
    ) {
      return;
    }
    const interval = window.setInterval(() => {
      setStats((prev) => {
        const normalized = normalizeDailyGoal(prev.dailyGoal);
        const nextGoal = {
          ...normalized,
          todayPlaySeconds: normalized.todayPlaySeconds + 1,
        };
        const next: ParlorStats = {
          ...prev,
          dailyGoal: nextGoal,
        };
        if (nextGoal.todayPlaySeconds % 5 === 0) {
          saveStats(next);
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [activeGame]);

  // Trigger congratulatory visual automatically when daily goal is met
  useEffect(() => {
    const today = getLocalDateKey();
    const goal = normalizeDailyGoal(stats.dailyGoal);
    if (isDailyGoalMet(goal) && goal.celebratedDate !== today) {
      soundFx.victory(soundEnabled);
      setShowGoalCelebration(true);
      setStats((prev) => {
        const updated: ParlorStats = {
          ...prev,
          dailyGoal: {
            ...normalizeDailyGoal(prev.dailyGoal),
            celebratedDate: today,
          },
        };
        saveStats(updated);
        return updated;
      });
    }
  }, [stats.dailyGoal, soundEnabled]);

  const handleUpdateDailyGoal = useCallback(
    (goalType: DailyGoalType, targetValue: number) => {
      const clampedTarget =
        goalType === 'duration'
          ? Math.min(120, Math.max(1, targetValue))
          : Math.min(20, Math.max(1, targetValue));

      setStats((prev) => {
        const current = normalizeDailyGoal(prev.dailyGoal);
        const nextGoal = {
          ...current,
          goalType,
          targetValue: clampedTarget,
          // Reset celebratedDate if new target isn't met yet so meeting it later celebrates
          celebratedDate: isDailyGoalMet({
            ...current,
            goalType,
            targetValue: clampedTarget,
          })
            ? current.celebratedDate
            : null,
        };
        const next: ParlorStats = {
          ...prev,
          dailyGoal: nextGoal,
        };
        saveStats(next);
        return next;
      });
    },
    []
  );

  const recordDailyActivity = useCallback(() => {
    setStats((prev) => {
      const result = recordDailyGamePlay(prev.dailyStreak);
      if (!result.justCreditedToday) return prev;

      const next: ParlorStats = {
        ...prev,
        dailyStreak: result.nextStreak,
      };
      saveStats(next);

      const milestoneText = result.newMilestone
        ? ` Unlocked "${result.newMilestone.title}" (+${result.pointsAwarded} pts).`
        : ` Earned +${result.pointsAwarded} daily streak points.`;
      setStreakNotice(
        `Day ${result.nextStreak.currentStreak} streak active.${milestoneText}`
      );
      return next;
    });
  }, []);

  const handleJigsawSolved = useCallback((gridSize: number, seconds: number) => {
    setStats((prev) => {
      const prevBest = prev.jigsawBestSeconds[gridSize];
      const challengeRes = applyDailyChallengeCompletion(prev, 'jigsaw');
      const goal = normalizeDailyGoal(prev.dailyGoal);
      const next: ParlorStats = {
        ...prev,
        jigsawSolved: prev.jigsawSolved + 1,
        jigsawBestSeconds: {
          ...prev.jigsawBestSeconds,
          [gridSize]:
            prevBest === undefined ? seconds : Math.min(prevBest, seconds),
        },
        dailyStreak: challengeRes.nextStreak,
        dailyChallenge: challengeRes.nextChallenge,
        dailyChallengeCount:
          prev.dailyChallengeCount +
          (challengeRes.justCompletedChallenge ? 1 : 0),
        dailyGoal: {
          ...goal,
          todayGamesCompleted: goal.todayGamesCompleted + 1,
        },
      };
      saveStats(next);
      return next;
    });
  }, []);

  const handleSudokuSolved = useCallback(
    (difficulty: string, seconds: number) => {
      setStats((prev) => {
        const prevBest = prev.sudokuBestSeconds[difficulty];
        const challengeRes = applyDailyChallengeCompletion(prev, 'sudoku');
        const goal = normalizeDailyGoal(prev.dailyGoal);
        const next: ParlorStats = {
          ...prev,
          sudokuSolved: prev.sudokuSolved + 1,
          sudokuHardSolved:
            prev.sudokuHardSolved + (difficulty === 'hard' ? 1 : 0),
          sudokuBestSeconds: {
            ...prev.sudokuBestSeconds,
            [difficulty]:
              prevBest === undefined ? seconds : Math.min(prevBest, seconds),
          },
          dailyStreak: challengeRes.nextStreak,
          dailyChallenge: challengeRes.nextChallenge,
          dailyChallengeCount:
            prev.dailyChallengeCount +
            (challengeRes.justCompletedChallenge ? 1 : 0),
          dailyGoal: {
            ...goal,
            todayGamesCompleted: goal.todayGamesCompleted + 1,
          },
        };
        saveStats(next);
        return next;
      });
    },
    []
  );

  const handleSlidingMove = useCallback(() => {
    setStats((prev) => {
      const next: ParlorStats = {
        ...prev,
        slidingTotalMoves: prev.slidingTotalMoves + 1,
      };
      saveStats(next);
      return next;
    });
  }, []);

  const handleSlidingSolved = useCallback((size: number, moves: number) => {
    setStats((prev) => {
      const prevBest = prev.slidingBestMoves[size];
      const challengeRes = applyDailyChallengeCompletion(prev, 'sliding');
      const goal = normalizeDailyGoal(prev.dailyGoal);
      const next: ParlorStats = {
        ...prev,
        slidingSolved: prev.slidingSolved + 1,
        slidingBestMoves: {
          ...prev.slidingBestMoves,
          [size]: prevBest === undefined ? moves : Math.min(prevBest, moves),
        },
        dailyStreak: challengeRes.nextStreak,
        dailyChallenge: challengeRes.nextChallenge,
        dailyChallengeCount:
          prev.dailyChallengeCount +
          (challengeRes.justCompletedChallenge ? 1 : 0),
        dailyGoal: {
          ...goal,
          todayGamesCompleted: goal.todayGamesCompleted + 1,
        },
      };
      saveStats(next);
      return next;
    });
  }, []);

  const handleMemorySolved = useCallback((gridKey: string, moves: number) => {
    setStats((prev) => {
      const prevBest = prev.memoryBestMoves[gridKey];
      const challengeRes = applyDailyChallengeCompletion(prev, 'memory');
      const goal = normalizeDailyGoal(prev.dailyGoal);
      const next: ParlorStats = {
        ...prev,
        memorySolved: prev.memorySolved + 1,
        memoryBestMoves: {
          ...prev.memoryBestMoves,
          [gridKey]:
            prevBest === undefined ? moves : Math.min(prevBest, moves),
        },
        dailyStreak: challengeRes.nextStreak,
        dailyChallenge: challengeRes.nextChallenge,
        dailyChallengeCount:
          prev.dailyChallengeCount +
          (challengeRes.justCompletedChallenge ? 1 : 0),
        dailyGoal: {
          ...goal,
          todayGamesCompleted: goal.todayGamesCompleted + 1,
        },
      };
      saveStats(next);
      return next;
    });
  }, []);

  const handleLightsSolved = useCallback((size: number, moves: number) => {
    setStats((prev) => {
      const prevBest = prev.lightsBestMoves[size];
      const challengeRes = applyDailyChallengeCompletion(prev, 'lights');
      const goal = normalizeDailyGoal(prev.dailyGoal);
      const next: ParlorStats = {
        ...prev,
        lightsSolved: prev.lightsSolved + 1,
        lightsBestMoves: {
          ...prev.lightsBestMoves,
          [size]: prevBest === undefined ? moves : Math.min(prevBest, moves),
        },
        dailyStreak: challengeRes.nextStreak,
        dailyChallenge: challengeRes.nextChallenge,
        dailyChallengeCount:
          prev.dailyChallengeCount +
          (challengeRes.justCompletedChallenge ? 1 : 0),
        dailyGoal: {
          ...goal,
          todayGamesCompleted: goal.todayGamesCompleted + 1,
        },
      };
      saveStats(next);
      return next;
    });
  }, []);

  const handleNumpusScore = useCallback(
    (score: number, reachedGoal: boolean) => {
      setStats((prev) => {
        const challengeRes = reachedGoal
          ? applyDailyChallengeCompletion(prev, 'numpus')
          : {
              nextStreak: recordDailyGamePlay(prev.dailyStreak).nextStreak,
              nextChallenge: normalizeDailyChallenge(prev.dailyChallenge),
              justCompletedChallenge: false,
            };
        const goal = normalizeDailyGoal(prev.dailyGoal);
        const next: ParlorStats = {
          ...prev,
          numpusSolved: prev.numpusSolved + (reachedGoal ? 1 : 0),
          numpusBestScore: Math.max(prev.numpusBestScore, score),
          dailyStreak: challengeRes.nextStreak,
          dailyChallenge: challengeRes.nextChallenge,
          dailyChallengeCount:
            prev.dailyChallengeCount +
            (challengeRes.justCompletedChallenge ? 1 : 0),
          dailyGoal: {
            ...goal,
            todayGamesCompleted:
              goal.todayGamesCompleted + (reachedGoal ? 1 : 0),
          },
        };
        saveStats(next);
        return next;
      });
    },
    []
  );

  const handleTetriEnd = useCallback((score: number) => {
    setStats((prev) => {
      const challengeRes =
        score > 0
          ? applyDailyChallengeCompletion(prev, 'tetri')
          : {
              nextStreak: recordDailyGamePlay(prev.dailyStreak).nextStreak,
              nextChallenge: normalizeDailyChallenge(prev.dailyChallenge),
              justCompletedChallenge: false,
            };
      const goal = normalizeDailyGoal(prev.dailyGoal);
      const next: ParlorStats = {
        ...prev,
        tetriGamesPlayed: prev.tetriGamesPlayed + 1,
        tetriBestScore: Math.max(prev.tetriBestScore, score),
        dailyStreak: challengeRes.nextStreak,
        dailyChallenge: challengeRes.nextChallenge,
        dailyChallengeCount:
          prev.dailyChallengeCount +
          (challengeRes.justCompletedChallenge ? 1 : 0),
        dailyGoal: {
          ...goal,
          todayGamesCompleted: goal.todayGamesCompleted + 1,
        },
      };
      saveStats(next);
      return next;
    });
  }, []);

  const handleSortingSolved = useCallback((difficulty: string, moves: number) => {
    setStats((prev) => {
      const prevBest = prev.sortingBestMoves[difficulty];
      const challengeRes = applyDailyChallengeCompletion(prev, 'sorting');
      const goal = normalizeDailyGoal(prev.dailyGoal);
      const next: ParlorStats = {
        ...prev,
        sortingSolved: prev.sortingSolved + 1,
        sortingBestMoves: {
          ...prev.sortingBestMoves,
          [difficulty]:
            prevBest === undefined ? moves : Math.min(prevBest, moves),
        },
        dailyStreak: challengeRes.nextStreak,
        dailyChallenge: challengeRes.nextChallenge,
        dailyChallengeCount:
          prev.dailyChallengeCount +
          (challengeRes.justCompletedChallenge ? 1 : 0),
        dailyGoal: {
          ...goal,
          todayGamesCompleted: goal.todayGamesCompleted + 1,
        },
      };
      saveStats(next);
      return next;
    });
  }, []);

  const handleTrafficSolved = useCallback((difficulty: string, moves: number) => {
    setStats((prev) => {
      const prevBest = prev.trafficBestMoves[difficulty];
      const challengeRes = applyDailyChallengeCompletion(prev, 'traffic');
      const goal = normalizeDailyGoal(prev.dailyGoal);
      const next: ParlorStats = {
        ...prev,
        trafficSolved: prev.trafficSolved + 1,
        trafficBestMoves: {
          ...prev.trafficBestMoves,
          [difficulty]:
            prevBest === undefined ? moves : Math.min(prevBest, moves),
        },
        dailyStreak: challengeRes.nextStreak,
        dailyChallenge: challengeRes.nextChallenge,
        dailyChallengeCount:
          prev.dailyChallengeCount +
          (challengeRes.justCompletedChallenge ? 1 : 0),
        dailyGoal: {
          ...goal,
          todayGamesCompleted: goal.todayGamesCompleted + 1,
        },
      };
      saveStats(next);
      return next;
    });
  }, []);

  const handleDriveSolved = useCallback((difficulty: string, seconds: number) => {
    setStats((prev) => {
      const prevBest = prev.driveBestSeconds[difficulty];
      const challengeRes = applyDailyChallengeCompletion(prev, 'drive');
      const goal = normalizeDailyGoal(prev.dailyGoal);
      const next: ParlorStats = {
        ...prev,
        driveSolved: prev.driveSolved + 1,
        driveBestSeconds: {
          ...prev.driveBestSeconds,
          [difficulty]:
            prevBest === undefined ? seconds : Math.min(prevBest, seconds),
        },
        dailyStreak: challengeRes.nextStreak,
        dailyChallenge: challengeRes.nextChallenge,
        dailyChallengeCount:
          prev.dailyChallengeCount +
          (challengeRes.justCompletedChallenge ? 1 : 0),
        dailyGoal: {
          ...goal,
          todayGamesCompleted: goal.todayGamesCompleted + 1,
        },
      };
      saveStats(next);
      return next;
    });
  }, []);

  const handleColorLinkSolved = useCallback(
    (difficulty: string, moves: number) => {
      setStats((prev) => {
        const prevBest = prev.colorLinkBestMoves[difficulty];
        const challengeRes = applyDailyChallengeCompletion(prev, 'colorlink');
        const goal = normalizeDailyGoal(prev.dailyGoal);
        const next: ParlorStats = {
          ...prev,
          colorLinkSolved: prev.colorLinkSolved + 1,
          colorLinkBestMoves: {
            ...prev.colorLinkBestMoves,
            [difficulty]:
              prevBest === undefined ? moves : Math.min(prevBest, moves),
          },
          dailyStreak: challengeRes.nextStreak,
          dailyChallenge: challengeRes.nextChallenge,
          dailyChallengeCount:
            prev.dailyChallengeCount +
            (challengeRes.justCompletedChallenge ? 1 : 0),
          dailyGoal: {
            ...goal,
            todayGamesCompleted: goal.todayGamesCompleted + 1,
          },
        };
        saveStats(next);
        return next;
      });
    },
    []
  );

  const handleChessSolved = useCallback((difficulty: string, moves: number) => {
    setStats((prev) => {
      const prevBest = prev.chessBestMoves[difficulty];
      const challengeRes = applyDailyChallengeCompletion(prev, 'chess');
      const goal = normalizeDailyGoal(prev.dailyGoal);
      const next: ParlorStats = {
        ...prev,
        chessSolved: prev.chessSolved + 1,
        chessBestMoves: {
          ...prev.chessBestMoves,
          [difficulty]:
            prevBest === undefined ? moves : Math.min(prevBest, moves),
        },
        dailyStreak: challengeRes.nextStreak,
        dailyChallenge: challengeRes.nextChallenge,
        dailyChallengeCount:
          prev.dailyChallengeCount +
          (challengeRes.justCompletedChallenge ? 1 : 0),
        dailyGoal: {
          ...goal,
          todayGamesCompleted: goal.todayGamesCompleted + 1,
        },
      };
      saveStats(next);
      return next;
    });
  }, []);

  const handleChessMatchEnd = useCallback((outcome: 'win' | 'loss' | 'draw') => {
    setStats((prev) => {
      const nextStreak = outcome === 'win' ? prev.chessWinStreak + 1 : 0;
      const nextBest = Math.max(prev.chessBestWinStreak, nextStreak);
      const next: ParlorStats = {
        ...prev,
        chessWinStreak: nextStreak,
        chessBestWinStreak: nextBest,
      };
      saveStats(next);
      return next;
    });
  }, []);

  const handleUpdateAlias = useCallback((nextAlias: string) => {
    setStats((prev) => {
      const next: ParlorStats = {
        ...prev,
        playerAlias: nextAlias,
      };
      saveStats(next);
      return next;
    });
  }, []);

  const navItems: Array<{ id: GameId; label: string }> = [
    { id: 'hub', label: 'All Games' },
    { id: 'chess', label: 'Chess' },
    { id: 'sudoku', label: 'Sudoku' },
    { id: 'leaderboards', label: 'Leaderboards' },
    { id: 'achievements', label: 'Achievements' },
  ];

  const allGameTabs: Array<{ id: GameId; label: string }> = [
    { id: 'chess', label: 'Chess' },
    { id: 'jigsaw', label: 'Jigsaw' },
    { id: 'sudoku', label: 'Sudoku' },
    { id: 'traffic', label: 'Traffic Jam' },
    { id: 'drive', label: 'Car & Bus' },
    { id: 'sliding', label: 'Sliding 15' },
    { id: 'numpus', label: 'Numpus' },
    { id: 'tetri', label: 'Tetri' },
    { id: 'sorting', label: 'Sorting' },
    { id: 'colorlink', label: 'Color Link' },
    { id: 'memory', label: 'Memory' },
    { id: 'lights', label: 'Lights Out' },
  ];

  const handleCompleteTour = useCallback((gameId: PlayableGameId) => {
    setActiveTourGame(null);
    setStats((prev) => {
      if (prev.touredGames.includes(gameId)) return prev;
      const next: ParlorStats = {
        ...prev,
        touredGames: [...prev.touredGames, gameId],
      };
      saveStats(next);
      return next;
    });
  }, []);

  function switchGame(id: GameId, achievementId?: string) {
    soundFx.click(soundEnabled);
    setActiveGame(id);
    if (id === 'achievements') {
      setFocusedAchievementId(achievementId);
    }
    if (
      id !== 'hub' &&
      id !== 'leaderboards' &&
      id !== 'achievements' &&
      id !== 'goalhistory'
    ) {
      if (!stats.touredGames.includes(id)) {
        setActiveTourGame(id);
      } else {
        setActiveTourGame(null);
      }
    } else {
      setActiveTourGame(null);
    }
  }

  const pickRandomMultiplayerGame = useCallback((excludeId?: GameId) => {
    const pool =
      excludeId && MULTIPLAYER_GAMES.some((g) => g.id === excludeId)
        ? MULTIPLAYER_GAMES.filter((g) => g.id !== excludeId)
        : MULTIPLAYER_GAMES;
    return pool[Math.floor(Math.random() * pool.length)];
  }, []);

  const handleToggleGameNight = () => {
    if (!gameNight) {
      const picked = pickRandomMultiplayerGame(activeGame);
      setGameNight(true);
      switchGame(picked.id);
      setStreakNotice(
        `Game Night Mode On — High-contrast dark theme active · Launched ${picked.name} (${picked.modeLabel}).`
      );
    } else {
      soundFx.click(soundEnabled);
      setGameNight(false);
      setStreakNotice('Game Night Mode Off — Restored daylight parlor theme.');
    }
  };

  const handleRollMultiplayerGame = () => {
    const picked = pickRandomMultiplayerGame(activeGame);
    if (!gameNight) setGameNight(true);
    switchGame(picked.id);
    setStreakNotice(
      `Game Night Shuffle — Switched to ${picked.name} (${picked.modeLabel}).`
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F4EF] text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => switchGame('hub')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-800 rounded"
          >
            LogicParlor
          </button>

          {/* Zone 2: 5 concise single-line game tabs */}
          <nav
            aria-label="Mind games navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeGame === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchGame(item.id)}
                  className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-emerald-800 text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Quick settings */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={gameNight}
              onClick={handleToggleGameNight}
              className={`flex items-center gap-2 px-3 py-2 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gameNight
                  ? 'bg-emerald-800 text-white border-emerald-700 hover:bg-emerald-900'
                  : 'text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border-slate-200'
              }`}
              title="Toggle high-contrast Game Night dark theme & random multiplayer game"
            >
              {gameNight ? (
                <Moon className="w-3.5 h-3.5 text-amber-300" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-slate-600" />
              )}
              <span className="hidden sm:inline">
                {gameNight ? 'Game Night: On' : 'Game Night'}
              </span>
            </button>
            <div ref={soundControlRef} className="relative flex items-center">
              <div className="flex items-center bg-[#F6F4EF] border border-slate-200 rounded-lg">
                <button
                  type="button"
                  onClick={handleToggleGlobalSound}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#EAE6DC] rounded-l-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  aria-label={
                    soundEnabled ? 'Mute all sound effects' : 'Enable sound effects'
                  }
                  title="Toggle global sound"
                >
                  {!anyChannelActive ? (
                    <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                  ) : partialSoundActive ? (
                    <Volume1 className="w-3.5 h-3.5 text-amber-600" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-emerald-800" />
                  )}
                  <span className="hidden sm:inline">
                    {!anyChannelActive
                      ? 'Sound Off'
                      : partialSoundActive
                        ? 'Custom'
                        : 'Sound On'}
                  </span>
                </button>
                <span className="w-px h-5 bg-slate-200 shrink-0" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setShowSoundSettings((prev) => !prev)}
                  className={`flex items-center gap-1 px-2.5 py-2 text-xs font-medium rounded-r-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    showSoundSettings
                      ? 'bg-emerald-800 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-[#EAE6DC]'
                  }`}
                  aria-expanded={showSoundSettings}
                  aria-haspopup="dialog"
                  aria-label="Open sound settings panel"
                  title="Configure interaction & victory sound volumes"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
              </div>
              <SoundSettingsPanel
                open={showSoundSettings}
                settings={soundSettings}
                onChange={handleUpdateSoundSettings}
                onClose={() => setShowSoundSettings(false)}
                anchorRef={soundControlRef}
              />
            </div>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div className="md:hidden border-t border-slate-100 px-4 flex items-center gap-4 overflow-x-auto">
          <button
            type="button"
            onClick={() => switchGame('hub')}
            className={`py-2.5 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
              activeGame === 'hub'
                ? 'border-emerald-800 text-slate-900'
                : 'border-transparent text-slate-500'
            }`}
          >
            All Games
          </button>
          <button
            type="button"
            onClick={() => switchGame('leaderboards')}
            className={`py-2.5 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
              activeGame === 'leaderboards'
                ? 'border-emerald-800 text-slate-900'
                : 'border-transparent text-slate-500'
            }`}
          >
            Leaderboards
          </button>
          <button
            type="button"
            onClick={() => switchGame('achievements')}
            className={`py-2.5 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
              activeGame === 'achievements'
                ? 'border-emerald-800 text-slate-900'
                : 'border-transparent text-slate-500'
            }`}
          >
            Achievements
          </button>
          <button
            type="button"
            onClick={() => switchGame('goalhistory')}
            className={`py-2.5 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
              activeGame === 'goalhistory'
                ? 'border-emerald-800 text-slate-900'
                : 'border-transparent text-slate-500'
            }`}
          >
            Goal History
          </button>
          {allGameTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => switchGame(item.id)}
              className={`py-2.5 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                activeGame === item.id
                  ? 'border-emerald-800 text-slate-900'
                  : 'border-transparent text-slate-500'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-7">
        {streakNotice && (
          <div
            role="status"
            className="mb-5 flex items-center justify-between gap-3 px-4 py-2.5 bg-white border border-emerald-200 rounded-xl text-xs font-medium text-slate-800"
          >
            <span className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-600 shrink-0" />
              {streakNotice}
            </span>
            <button
              type="button"
              onClick={() => setStreakNotice(null)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Dismiss streak notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {activeGame === 'hub' && (
          <div className="space-y-8">
            {/* Clean Editorial Parlor Header with Daily Login Streak Counter */}
            <section className="pb-6 border-b border-slate-200 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="max-w-2xl">
                  <h1 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 tracking-tight text-balance">
                    Twelve Classic Mind Games &amp; Simulations, Built for Focus.
                  </h1>
                  <p className="text-sm sm:text-base text-slate-600 mt-2.5 leading-relaxed">
                    Play full-rules Chess against a tactical bot or friend, race
                    Apex Circuit or pilot a Metro bus corridor, clear traffic
                    jams, link matching colors, assemble jigsaws, solve Sudoku
                    grids, merge numbers in Numpus, stack Tetri blocks, sort
                    tokens, slide tiles, or clear light matrices.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={gameNight}
                      onClick={handleToggleGameNight}
                      className={`flex items-center gap-2.5 px-4 py-2 text-xs font-semibold border rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        gameNight
                          ? 'bg-emerald-800 text-white border-emerald-700 hover:bg-emerald-900'
                          : 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                      }`}
                    >
                      {gameNight ? (
                        <Sun className="w-3.5 h-3.5 text-amber-300" />
                      ) : (
                        <Moon className="w-3.5 h-3.5 text-amber-300" />
                      )}
                      <span>
                        {gameNight ? 'Game Night: On' : 'Game Night Mode'}
                      </span>
                      <span
                        className="ml-1 inline-flex items-center gap-1 pl-2 border-l border-white/25 text-[11px] font-normal opacity-90"
                      >
                        <Users className="w-3 h-3" />
                        {gameNight ? 'Exit Dark UI' : 'Random 2P'}
                      </span>
                    </button>
                    {gameNight && (
                      <button
                        type="button"
                        onClick={handleRollMultiplayerGame}
                        className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-[#EAE6DC]/60 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Shuffle className="w-3.5 h-3.5 text-emerald-800" />
                        Roll 2P Game
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => switchGame('leaderboards')}
                      className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-[#EAE6DC]/60 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trophy className="w-3.5 h-3.5 text-amber-600" />
                      Global Leaderboards
                      <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                    <button
                      type="button"
                      onClick={() => switchGame('achievements')}
                      className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Award className="w-3.5 h-3.5 text-emerald-800" />
                      Achievements ({achievementsSummary.unlockedCount}/
                      {achievementsSummary.totalCount})
                      <ArrowRight className="w-3.5 h-3.5 text-emerald-800" />
                    </button>
                    <button
                      type="button"
                      onClick={() => switchGame('goalhistory')}
                      className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-[#EAE6DC]/60 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <BarChart3 className="w-3.5 h-3.5 text-emerald-800" />
                      Daily Goals History
                      <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                  </div>
                </div>

                {/* Hub Header Streak & Daily Goal Cards */}
                <div className="flex flex-wrap items-stretch gap-3 shrink-0">
                  <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-center gap-4">
                    <div className="flex items-center gap-2.5">
                      <Flame
                        className={`w-5 h-5 shrink-0 ${
                          playedToday ? 'text-amber-600' : 'text-slate-400'
                        }`}
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                            {effectiveStreak}{' '}
                            {effectiveStreak === 1 ? 'Day' : 'Days'}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={`text-xs font-medium ${
                              playedToday
                                ? 'text-emerald-800'
                                : 'text-amber-700'
                            }`}
                          >
                            {playedToday
                              ? 'Today Complete'
                              : 'Play 1 game today'}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                          {stats.dailyStreak.rewardPoints} pts · Best{' '}
                          {stats.dailyStreak.bestStreak}d · {totalSolved} solved
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundFx.click(soundEnabled);
                        document
                          .getElementById('streak-calendar')
                          ?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'center',
                          });
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Calendar
                    </button>
                  </div>

                  {/* Daily Play Duration / Game Count Goal Card */}
                  {(() => {
                    const normalizedGoal = normalizeDailyGoal(stats.dailyGoal);
                    const goalMet = isDailyGoalMet(normalizedGoal);
                    const isDuration = normalizedGoal.goalType === 'duration';
                    const currentVal = isDuration
                      ? normalizedGoal.todayPlaySeconds
                      : normalizedGoal.todayGamesCompleted;
                    const targetTotal = isDuration
                      ? normalizedGoal.targetValue * 60
                      : normalizedGoal.targetValue;
                    const pct = Math.min(
                      100,
                      Math.round((currentVal / Math.max(1, targetTotal)) * 100)
                    );

                    return (
                      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-center gap-4">
                        <div className="flex items-center gap-2.5 min-w-[165px]">
                          {isDuration ? (
                            <Clock
                              className={`w-5 h-5 shrink-0 ${
                                goalMet ? 'text-emerald-700' : 'text-slate-500'
                              }`}
                            />
                          ) : (
                            <Target
                              className={`w-5 h-5 shrink-0 ${
                                goalMet ? 'text-emerald-700' : 'text-slate-500'
                              }`}
                            />
                          )}
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                                {isDuration
                                  ? `${formatDuration(
                                      normalizedGoal.todayPlaySeconds
                                    )} / ${normalizedGoal.targetValue}m`
                                  : `${normalizedGoal.todayGamesCompleted} / ${normalizedGoal.targetValue} games`}
                              </span>
                              <span
                                className="text-slate-300"
                                aria-hidden="true"
                              >
                                ·
                              </span>
                              <span
                                className={`text-xs font-medium ${
                                  goalMet
                                    ? 'text-emerald-800'
                                    : 'text-slate-600'
                                }`}
                              >
                                {goalMet ? 'Goal Met' : `${pct}%`}
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-[#EAE6DC] rounded-full overflow-hidden mt-1.5">
                              <div
                                className={`h-full transition-all duration-300 ${
                                  goalMet ? 'bg-emerald-700' : 'bg-slate-800'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {goalMet && (
                            <button
                              type="button"
                              onClick={() => {
                                soundFx.victory(soundEnabled);
                                setShowGoalCelebration(true);
                              }}
                              className="px-2.5 py-1.5 text-xs font-medium text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Celebrate
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => switchGame('goalhistory')}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            title="View 30-day daily goals bar chart"
                          >
                            <BarChart3 className="w-3.5 h-3.5 text-emerald-800" />
                            History
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.click(soundEnabled);
                              setShowGoalEditor((prev) => !prev);
                            }}
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            {showGoalEditor ? 'Done' : 'Set Goal'}
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Expandable Daily Goal Configurator */}
              {showGoalEditor && (
                <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-5">
                  <div className="space-y-1">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Daily Focus Goal
                    </h2>
                    <p className="text-xs text-slate-500">
                      Choose whether to track active play minutes or completed
                      puzzles each day.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div
                      role="group"
                      aria-label="Daily goal metric type"
                      className="flex items-center gap-1 p-1 bg-[#EAE6DC] rounded-lg"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.click(soundEnabled);
                          handleUpdateDailyGoal(
                            'duration',
                            stats.dailyGoal.goalType === 'duration'
                              ? stats.dailyGoal.targetValue
                              : 10
                          );
                        }}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          stats.dailyGoal.goalType === 'duration'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Play Duration
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.click(soundEnabled);
                          handleUpdateDailyGoal(
                            'games',
                            stats.dailyGoal.goalType === 'games'
                              ? stats.dailyGoal.targetValue
                              : 2
                          );
                        }}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          stats.dailyGoal.goalType === 'games'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Game Count
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {(stats.dailyGoal.goalType === 'duration'
                        ? [5, 10, 15, 30]
                        : [1, 2, 3, 5]
                      ).map((presetVal) => {
                        const active = stats.dailyGoal.targetValue === presetVal;
                        return (
                          <button
                            key={presetVal}
                            type="button"
                            onClick={() => {
                              soundFx.click(soundEnabled);
                              handleUpdateDailyGoal(
                                stats.dailyGoal.goalType,
                                presetVal
                              );
                            }}
                            className={`px-3 py-1.5 text-xs font-mono font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-emerald-800 text-white border-emerald-800'
                                : 'bg-[#F6F4EF] text-slate-700 border-slate-200 hover:bg-[#EAE6DC]'
                            }`}
                          >
                            {stats.dailyGoal.goalType === 'duration'
                              ? `${presetVal} min`
                              : `${presetVal} ${
                                  presetVal === 1 ? 'game' : 'games'
                                }`}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.click(soundEnabled);
                          handleUpdateDailyGoal(
                            stats.dailyGoal.goalType,
                            stats.dailyGoal.targetValue - 1
                          );
                        }}
                        className="w-8 h-8 flex items-center justify-center text-sm font-mono font-semibold bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg cursor-pointer"
                        aria-label="Decrease daily target"
                      >
                        −
                      </button>
                      <span className="min-w-[54px] text-center text-xs font-mono font-semibold text-slate-900 tabular-nums">
                        {stats.dailyGoal.targetValue}{' '}
                        {stats.dailyGoal.goalType === 'duration' ? 'min' : 'g'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.click(soundEnabled);
                          handleUpdateDailyGoal(
                            stats.dailyGoal.goalType,
                            stats.dailyGoal.targetValue + 1
                          );
                        }}
                        className="w-8 h-8 flex items-center justify-center text-sm font-mono font-semibold bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg cursor-pointer"
                        aria-label="Increase daily target"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              )}

            </section>

            {/* Full 30-Day Streak Calendar Heatmap (replaces 7-day linear strip) */}
            <StreakCalendarSection
              stats={stats}
              soundEnabled={soundEnabled}
              onOpenGoalHistory={() => switchGame('goalhistory')}
            />

            {/* Today's Featured Daily Challenge Card */}
            <section
              aria-label="Daily Challenge"
              className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
            >
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <CalendarCheck2 className="w-3.5 h-3.5 text-emerald-800" />
                  <span className="font-semibold text-emerald-800">
                    Daily Challenge
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{dailyChallenge.meta.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    2× Daily Streak Points ({DAILY_STREAK_BASE_POINTS * 2} pts)
                  </span>
                </div>
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Today&apos;s Pick: {dailyChallenge.meta.name}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {dailyChallenge.meta.summary} Complete today&apos;s featured
                  game to earn +{DAILY_STREAK_BASE_POINTS} bonus points on top
                  of your daily streak reward.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 shrink-0">
                {dailyChallengeCompleted ? (
                  <div className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg">
                    <Check className="w-4 h-4 text-emerald-700" />
                    <span>
                      Completed · +{DAILY_STREAK_BASE_POINTS} Bonus Claimed
                    </span>
                  </div>
                ) : (
                  <span className="text-xs font-mono font-medium text-amber-800 tabular-nums">
                    +{DAILY_STREAK_BASE_POINTS} bonus pts available
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => switchGame(dailyChallenge.gameId)}
                  className={`flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    dailyChallengeCompleted
                      ? 'text-slate-800 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200'
                      : 'text-white bg-emerald-800 hover:bg-emerald-900'
                  }`}
                >
                  {dailyChallengeCompleted
                    ? `Play ${dailyChallenge.meta.name}`
                    : 'Start Daily Challenge'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </section>

            {/* Hub Visual Trophy Gallery Showcase */}
            <section
              aria-label="Visual Trophy Gallery"
              className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Trophy className="w-3.5 h-3.5 text-amber-600" />
                    <span className="font-semibold text-emerald-800">
                      Visual Trophy Gallery
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {achievementsSummary.unlockedCount}/
                      {achievementsSummary.totalCount} Badges Unlocked (
                      {achievementsSummary.completionPct}%)
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-900 mt-0.5">
                    Milestone Badges &amp; 3D Trophy Hall
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => switchGame('achievements')}
                  className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
                >
                  <Box className="w-3.5 h-3.5 text-emerald-400" />
                  Launch 3D Trophy Room
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                {achievementsSummary.items.map((badge) => {
                  const tierInfo = TIER_META[badge.tier];
                  return (
                    <button
                      key={badge.id}
                      type="button"
                      onClick={() => switchGame('achievements', badge.id)}
                      title={`${badge.title} — ${badge.description}`}
                      className={`group text-left p-3 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                        badge.unlocked
                          ? 'bg-[#F6F4EF]/70 hover:bg-emerald-50/70 border-emerald-300'
                          : 'bg-[#F6F4EF]/40 hover:bg-[#EAE6DC]/60 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                            badge.unlocked
                              ? `${tierInfo.badgeBgClass} ${tierInfo.badgeBorderClass}`
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          {badge.unlocked ? (
                            badge.sculptKind === 'crown' ? (
                              <Crown className="w-4 h-4 text-amber-600" />
                            ) : badge.sculptKind === 'chalice' ? (
                              <Trophy className="w-4 h-4 text-amber-600" />
                            ) : badge.sculptKind === 'wheel' ? (
                              <Award className="w-4 h-4 text-emerald-800" />
                            ) : (
                              <Sparkles className="w-4 h-4 text-slate-700" />
                            )
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-slate-400" />
                          )}
                        </div>
                        <span
                          className={`text-[10px] font-mono font-semibold ${
                            badge.unlocked
                              ? 'text-emerald-800'
                              : 'text-slate-400'
                          }`}
                        >
                          {badge.unlocked ? tierInfo.label : `${badge.pct}%`}
                        </span>
                      </div>

                      <div>
                        <p
                          className={`text-xs font-semibold leading-tight truncate ${
                            badge.unlocked ? 'text-slate-900' : 'text-slate-600'
                          }`}
                        >
                          {badge.title}
                        </p>
                        <p className="text-[10px] font-mono text-slate-500 tabular-nums mt-0.5 truncate">
                          {badge.current}/{badge.target} {badge.unit}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Featured Jigsaw Card + Companion Mind Games */}
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Featured Jigsaw Card */}
              <article className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                  <div className="sm:col-span-6 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Puzzle className="w-3.5 h-3.5 text-emerald-800" />
                      <span>Spatial Assembly</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        3×3 to 5×5
                      </span>
                    </div>
                    <h2 className="font-display text-2xl font-semibold text-slate-900">
                      Interlocking Jigsaw
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Four original illustrated worlds cut into genuine
                      interlocking jigsaw pieces. Drag pieces freely or tap to
                      snap them into place.
                    </p>
                    <div className="pt-2 flex flex-wrap items-center gap-4 text-xs font-mono text-slate-500 tabular-nums">
                      <span>{stats.jigsawSolved} completed</span>
                      {stats.jigsawBestSeconds[4] !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            4×4 Best {formatDuration(stats.jigsawBestSeconds[4])}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="sm:col-span-6 grid grid-cols-2 gap-2">
                    {JIGSAW_ARTWORKS.map((art) => (
                      <div
                        key={art.id}
                        className="aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-100"
                      >
                        <img
                          src={art.imageUrl}
                          alt={art.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-500">
                    4 illustrated boards included
                  </span>
                  <button
                    type="button"
                    onClick={() => switchGame('jigsaw')}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Play Jigsaw
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>

              {/* Sudoku Card */}
              <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Grid3X3 className="w-3.5 h-3.5 text-emerald-800" />
                    <span>Number Deduction</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">9×9</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Classic Sudoku
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Unique-solution 9×9 puzzles across Easy, Medium, and Hard
                    with pencil notes, undo history, and conflict checks.
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {stats.sudokuSolved} solved
                  </span>
                  <button
                    type="button"
                    onClick={() => switchGame('sudoku')}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Play Sudoku
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>

              {/* Sliding 15 Card */}
              <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <LayoutGrid className="w-3.5 h-3.5 text-emerald-800" />
                    <span>Sequential Logic</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">3×3 to 5×5</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Sliding 15 Puzzle
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Mathematically verified solvable deals with multi-tile row
                    sliding, undo history, and keyboard arrow controls.
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {stats.slidingBestMoves[4] !== undefined
                      ? `Best ${stats.slidingBestMoves[4]} moves`
                      : `${stats.slidingSolved} solved`}
                  </span>
                  <button
                    type="button"
                    onClick={() => switchGame('sliding')}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Play Sliding 15
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>

              {/* Memory Pattern Cards */}
              <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Layers className="w-3.5 h-3.5 text-emerald-800" />
                    <span>Visual Recall</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">8 to 12 pairs</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                      <Users className="w-3 h-3" />
                      2P Local
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Memory Pattern Cards
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Match illustrated botanical and geometric emblems across
                    three deck sizes solo or in a head-to-head 2P Duel.
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {stats.memorySolved} solved
                  </span>
                  <button
                    type="button"
                    onClick={() => switchGame('memory')}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Play Memory
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>

              {/* Lights Out Matrix */}
              <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                    <span>Binary Matrix</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">4×4 to 6×6</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Lights Out
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Toggle orthogonal light clusters until every cell goes dark.
                    Includes guaranteed-solvable deals and optimal move hints.
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {stats.lightsSolved} cleared
                  </span>
                  <button
                    type="button"
                    onClick={() => switchGame('lights')}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Play Lights Out
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
              {/* Numpus 2048 Card */}
              <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Hash className="w-3.5 h-3.5 text-emerald-800" />
                    <span>Number Merge</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">512 to 2048</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Numpus 2048
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Slide and combine matching powers of two on a 4×4 grid with
                    undo support and Easy, Medium, and Hard target tiles.
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {stats.numpusBestScore > 0
                      ? `Best ${stats.numpusBestScore} pts`
                      : `${stats.numpusSolved} goals reached`}
                  </span>
                  <button
                    type="button"
                    onClick={() => switchGame('numpus')}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Play Numpus
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>

              {/* Tetri Block Stack Card */}
              <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Blocks className="w-3.5 h-3.5 text-emerald-800" />
                    <span>Spatial Reflex</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">10×20</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Tetri Block Stack
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Rotate and drop falling tetrominoes to clear full rows, with
                    ghost landing previews, hold piece slot, and speed tiers.
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {stats.tetriBestScore > 0
                      ? `Best ${stats.tetriBestScore} pts`
                      : `${stats.tetriGamesPlayed} rounds`}
                  </span>
                  <button
                    type="button"
                    onClick={() => switchGame('tetri')}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Play Tetri
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>

              {/* Token Sorting Card */}
              <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <ArrowUpDown className="w-3.5 h-3.5 text-emerald-800" />
                    <span>Sorting Problem</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">4 to 8 stacks</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Token Sorting Problem
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Group matching color-and-letter tokens into uniform stacks
                    using empty buffer tubes, undo moves, and constructive
                    hints.
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {stats.sortingSolved} solved
                  </span>
                  <button
                    type="button"
                    onClick={() => switchGame('sorting')}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Play Sorting
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>

              {/* Traffic Jam Sort Out & Vehicle Simulation Card */}
              <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Car className="w-3.5 h-3.5 text-emerald-800" />
                    <span>Vehicle Simulation</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">6×6 Jam &amp; Signal</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Traffic Jam &amp; Intersection
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Slide gridlocked cars and trucks out of crowded lanes, or
                    orchestrate live 4-way traffic lights to keep queues moving.
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {stats.trafficSolved} cleared
                  </span>
                  <button
                    type="button"
                    onClick={() => switchGame('traffic')}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Play Traffic Jam
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>

              {/* Car Racing & Bus Route Simulation Card */}
              <article className="md:col-span-2 lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2.5 max-w-xl">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Flag className="w-3.5 h-3.5 text-emerald-800" />
                    <span>Driving Simulation</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      Apex Circuit &amp; Metro Bus
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                      <Users className="w-3 h-3" />
                      2P Local
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Car Racing &amp; Bus Simulation
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Sprint solo against three AI rivals or race 2-player
                    split-keyboard (WASD vs Arrows) on Apex Circuit, or switch
                    to the Metro bus corridor for smooth route transit.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-5 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 shrink-0">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {stats.driveSolved} finished
                  </span>
                  <button
                    type="button"
                    onClick={() => switchGame('drive')}
                    className="flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Play Car &amp; Bus
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>

              {/* Color Link Card */}
              <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Route className="w-3.5 h-3.5 text-emerald-800" />
                    <span>Path Topology</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">5×5 to 7×7</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Color Link
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Draw non-crossing color pipes between matching lettered
                    nodes until every square on the board is filled cleanly.
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {stats.colorLinkSolved} linked
                  </span>
                  <button
                    type="button"
                    onClick={() => switchGame('colorlink')}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Play Color Link
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>

              {/* Parlor Chess Featured Card */}
              <article className="md:col-span-2 lg:col-span-3 bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2.5 max-w-2xl">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Crown className="w-3.5 h-3.5 text-emerald-800" />
                    <span>Classical Strategy</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      vs Tactical Bot
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                      <Users className="w-3 h-3" />
                      2P Local
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Parlor Chess
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Full FIDE chess with castling, en passant, pawn promotion,
                    algebraic notation history, engine move hints, and three AI
                    difficulty levels—or play Pass &amp; Play on one board.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-5 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 shrink-0">
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {stats.chessSolved} won
                  </span>
                  <button
                    type="button"
                    onClick={() => switchGame('chess')}
                    className="flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Play Chess
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            </section>
          </div>
        )}

        {activeGame === 'leaderboards' && (
          <div className="space-y-4">
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => switchGame('hub')}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer whitespace-nowrap"
              >
                Back to Hub
              </button>
            </div>
            <GlobalLeaderboardsView
              stats={stats}
              soundEnabled={soundEnabled}
              onUpdateAlias={handleUpdateAlias}
              onPlayGame={switchGame}
            />
          </div>
        )}

        {activeGame === 'achievements' && (
          <AchievementsView
            stats={stats}
            soundEnabled={soundEnabled}
            initialSelectedId={focusedAchievementId}
            onPlayGame={(id) => switchGame(id)}
            onBackHub={() => switchGame('hub')}
          />
        )}

        {activeGame === 'goalhistory' && (
          <DailyGoalsHistoryView
            stats={stats}
            soundEnabled={soundEnabled}
            onBackHub={() => switchGame('hub')}
            onPlayDailyChallenge={() => switchGame(dailyChallenge.gameId)}
          />
        )}

        {activeGame !== 'hub' &&
          activeGame !== 'leaderboards' &&
          activeGame !== 'achievements' &&
          activeGame !== 'goalhistory' && (
            <div
              onPointerDownCapture={recordDailyActivity}
              onKeyDownCapture={recordDailyActivity}
              className="space-y-4"
            >
              {/* Quick-Jump Sub-Bar for all 11 games + Quick Start Tour replay */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-200/80">
                <div className="hidden md:flex items-center gap-1.5 flex-wrap">
                  {allGameTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => switchGame(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        activeGame === tab.id
                          ? 'bg-emerald-800 text-white'
                          : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3 ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click(soundEnabled);
                      setActiveTourGame(activeGame as PlayableGameId);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    Quick Start Tour
                  </button>
                  <button
                    type="button"
                    onClick={() => switchGame('hub')}
                    className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Back to Hub
                  </button>
                </div>
              </div>

              {gameNight && (
                <div className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="flex items-center gap-2 text-slate-700">
                    <Moon className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      <strong className="text-slate-900">Game Night Active:</strong>{' '}
                      High-contrast dark theme enabled ·{' '}
                      {MULTIPLAYER_GAMES.some((g) => g.id === activeGame)
                        ? `Playing ${
                            MULTIPLAYER_GAMES.find((g) => g.id === activeGame)
                              ?.modeLabel
                          } multiplayer.`
                        : 'Roll a 2-player game anytime.'}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRollMultiplayerGame}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      Next Random 2P Game
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleGameNight}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Sun className="w-3.5 h-3.5" />
                      Exit Game Night
                    </button>
                  </div>
                </div>
              )}

              {activeGame === dailyChallenge.gameId && (
                <div className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="flex items-center gap-2 text-slate-700">
                    <CalendarCheck2 className="w-4 h-4 text-emerald-800 shrink-0" />
                    <span>
                      <strong className="text-slate-900">Daily Challenge:</strong>{' '}
                      {dailyChallengeCompleted
                        ? `Completed today — 2× daily streak points (${DAILY_STREAK_BASE_POINTS * 2} pts) claimed.`
                        : `Complete this game to earn +${DAILY_STREAK_BASE_POINTS} bonus streak points (2× daily reward).`}
                    </span>
                  </span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      dailyChallengeCompleted
                        ? 'text-emerald-800'
                        : 'text-amber-700'
                    }`}
                  >
                    {dailyChallengeCompleted ? '2× Claimed' : '2× Active'}
                  </span>
                </div>
              )}

              <div ref={gameContainerRef}>
                {activeGame === 'jigsaw' && (
                  <JigsawGame
                    soundEnabled={soundEnabled}
                    onSolved={handleJigsawSolved}
                    bestSeconds={stats.jigsawBestSeconds[4]}
                  />
                )}

                {activeGame === 'sudoku' && (
                  <SudokuGame
                    soundEnabled={soundEnabled}
                    onSolved={handleSudokuSolved}
                    bestSeconds={stats.sudokuBestSeconds}
                  />
                )}

                {activeGame === 'sliding' && (
                  <SlidingPuzzleGame
                    soundEnabled={soundEnabled}
                    onSolved={handleSlidingSolved}
                    onMoveMade={handleSlidingMove}
                    bestMoves={stats.slidingBestMoves}
                  />
                )}

                {activeGame === 'memory' && (
                  <MemoryGame
                    soundEnabled={soundEnabled}
                    onSolved={handleMemorySolved}
                    bestMoves={stats.memoryBestMoves}
                    preferMultiplayer={gameNight}
                  />
                )}

                {activeGame === 'lights' && (
                  <LightsOutGame
                    soundEnabled={soundEnabled}
                    onSolved={handleLightsSolved}
                    bestMoves={stats.lightsBestMoves}
                  />
                )}

                {activeGame === 'numpus' && (
                  <NumpusGame
                    soundEnabled={soundEnabled}
                    onScoreChange={handleNumpusScore}
                    bestScore={stats.numpusBestScore}
                  />
                )}

                {activeGame === 'tetri' && (
                  <TetriGame
                    soundEnabled={soundEnabled}
                    onGameEnd={handleTetriEnd}
                    bestScore={stats.tetriBestScore}
                  />
                )}

                {activeGame === 'sorting' && (
                  <SortingGame
                    soundEnabled={soundEnabled}
                    onSolved={handleSortingSolved}
                    bestMoves={stats.sortingBestMoves}
                  />
                )}

                {activeGame === 'traffic' && (
                  <TrafficJamGame
                    soundEnabled={soundEnabled}
                    onSolved={handleTrafficSolved}
                    bestMoves={stats.trafficBestMoves}
                  />
                )}

                {activeGame === 'drive' && (
                  <DriveSimGame
                    soundEnabled={soundEnabled}
                    onSolved={handleDriveSolved}
                    bestSeconds={stats.driveBestSeconds}
                    preferMultiplayer={gameNight}
                  />
                )}

                {activeGame === 'chess' && (
                  <ChessGame
                    soundEnabled={soundEnabled}
                    onSolved={handleChessSolved}
                    onMatchEnd={handleChessMatchEnd}
                    bestMoves={stats.chessBestMoves}
                    preferMultiplayer={gameNight}
                  />
                )}

                {activeGame === 'colorlink' && (
                  <ColorLinkGame
                    soundEnabled={soundEnabled}
                    onSolved={handleColorLinkSolved}
                    bestMoves={stats.colorLinkBestMoves}
                  />
                )}
              </div>

            {activeTourGame === activeGame && (
              <QuickStartTour
                gameId={activeTourGame}
                open={true}
                soundEnabled={soundEnabled}
                containerRef={gameContainerRef}
                onComplete={handleCompleteTour}
              />
            )}
          </div>
        )}
      </main>

      <GoalCelebrationModal
        open={showGoalCelebration}
        goal={normalizeDailyGoal(stats.dailyGoal)}
        streakCount={effectiveStreak}
        rewardPoints={stats.dailyStreak.rewardPoints}
        onClose={() => setShowGoalCelebration(false)}
        onReturnHub={() => {
          setShowGoalCelebration(false);
          setActiveGame('hub');
        }}
      />
    </div>
  );
}
