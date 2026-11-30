import { useEffect } from 'react';
import { Award, CheckCircle2, Flame, X } from 'lucide-react';
import type { DailyGoalState } from '../types/games';
import { formatDuration } from '../utils/stats';

interface GoalCelebrationModalProps {
  open: boolean;
  goal: DailyGoalState;
  streakCount: number;
  rewardPoints: number;
  onClose: () => void;
  onReturnHub: () => void;
}

export function GoalCelebrationModal({
  open,
  goal,
  streakCount,
  rewardPoints,
  onClose,
  onReturnHub,
}: GoalCelebrationModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const isDuration = goal.goalType === 'duration';
  const summaryText = isDuration
    ? `${goal.targetValue}-minute play duration goal achieved (${formatDuration(
        goal.todayPlaySeconds
      )} played today)`
    : `${goal.targetValue} daily ${
        goal.targetValue === 1 ? 'game' : 'games'
      } completed (${goal.todayGamesCompleted} finished today)`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Daily goal achieved"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 text-center overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-800 rounded-lg cursor-pointer"
          aria-label="Close celebration dialog"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Custom geometric laurel & trophy SVG emblem */}
        <div className="mx-auto w-24 h-24 relative flex items-center justify-center mb-4">
          <svg
            viewBox="0 0 96 96"
            className="w-full h-full"
            aria-hidden="true"
          >
            <circle
              cx="48"
              cy="48"
              r="42"
              fill="#ECFDF5"
              stroke="#A7F3D0"
              strokeWidth="2"
            />
            <circle
              cx="48"
              cy="48"
              r="32"
              fill="none"
              stroke="#065F46"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            {/* Radiating celebration ticks */}
            <g stroke="#D97706" strokeWidth="2.5" strokeLinecap="round">
              <line x1="48" y1="6" x2="48" y2="12" />
              <line x1="48" y1="84" x2="48" y2="90" />
              <line x1="6" y1="48" x2="12" y2="48" />
              <line x1="84" y1="48" x2="90" y2="48" />
              <line x1="18" y1="18" x2="23" y2="23" />
              <line x1="73" y1="73" x2="78" y2="78" />
              <line x1="78" y1="18" x2="73" y2="23" />
              <line x1="23" y1="73" x2="18" y2="78" />
            </g>
          </svg>
          <Award className="w-10 h-10 text-emerald-800 absolute" />
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 mb-1">
          <CheckCircle2 className="w-4 h-4" />
          Daily Target Reached
        </div>

        <h2 className="font-display text-2xl font-semibold text-slate-900">
          Congratulations!
        </h2>

        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          {summaryText}.
        </p>

        <div className="mt-5 py-3 px-4 bg-[#F6F4EF] border border-slate-200 rounded-xl flex items-center justify-center gap-5 text-xs font-mono text-slate-700 tabular-nums">
          <span className="flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-amber-600" />
            {streakCount} {streakCount === 1 ? 'Day' : 'Days'} Streak
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span>{rewardPoints} Total Pts</span>
        </div>

        <div className="mt-6 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer"
          >
            Keep Playing
          </button>
          <button
            type="button"
            onClick={onReturnHub}
            className="flex-1 py-2.5 px-4 text-xs font-semibold text-slate-800 bg-[#F6F4EF] hover:bg-[#EAE6DC] border border-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            View Hub
          </button>
        </div>
      </div>
    </div>
  );
}
