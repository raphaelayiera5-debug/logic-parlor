import { useEffect, useRef } from 'react';
import {
  Play,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DEFAULT_SOUND_SETTINGS,
  soundFx,
  type SoundSettings,
} from '../utils/sound';

interface SoundSettingsPanelProps {
  open: boolean;
  settings: SoundSettings;
  onChange: (next: SoundSettings) => void;
  onClose: () => void;
  anchorRef?: React.RefObject<HTMLElement | null>;
}

export function SoundSettingsPanel({
  open,
  settings,
  onChange,
  onClose,
  anchorRef,
}: SoundSettingsPanelProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef?.current?.contains(target)) return;
      onClose();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [anchorRef, onClose, open]);

  if (!open) return null;

  const interactionActive =
    settings.masterEnabled &&
    settings.interactionEnabled &&
    settings.interactionVolume > 0;
  const victoryActive =
    settings.masterEnabled &&
    settings.victoryEnabled &&
    settings.victoryVolume > 0;

  const handleToggleMaster = () => {
    const nextMaster = !settings.masterEnabled;
    const next: SoundSettings = {
      ...settings,
      masterEnabled: nextMaster,
      interactionEnabled:
        nextMaster && !settings.interactionEnabled && !settings.victoryEnabled
          ? true
          : settings.interactionEnabled,
      victoryEnabled:
        nextMaster && !settings.interactionEnabled && !settings.victoryEnabled
          ? true
          : settings.victoryEnabled,
    };
    onChange(next);
    if (nextMaster && next.interactionEnabled && next.interactionVolume > 0) {
      soundFx.previewInteraction(next.interactionVolume);
    }
  };

  const handleToggleInteraction = () => {
    const nextEnabled = !settings.interactionEnabled;
    const next: SoundSettings = {
      ...settings,
      interactionEnabled: nextEnabled,
    };
    onChange(next);
    if (settings.masterEnabled && nextEnabled && next.interactionVolume > 0) {
      soundFx.previewInteraction(next.interactionVolume);
    }
  };

  const handleToggleVictory = () => {
    const nextEnabled = !settings.victoryEnabled;
    const next: SoundSettings = {
      ...settings,
      victoryEnabled: nextEnabled,
    };
    onChange(next);
    if (settings.masterEnabled && nextEnabled && next.victoryVolume > 0) {
      soundFx.previewVictory(next.victoryVolume);
    }
  };

  const handleReset = () => {
    const next = { ...DEFAULT_SOUND_SETTINGS };
    onChange(next);
    soundFx.previewInteraction(next.interactionVolume);
  };

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Sound Settings"
      className="absolute right-0 top-full mt-2 w-[min(calc(100vw-2rem),380px)] bg-white border border-slate-200 rounded-xl shadow-lg p-4 space-y-4 z-50"
    >
      {/* Panel Header */}
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#F6F4EF] border border-slate-200 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-4 h-4 text-emerald-800" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 leading-tight">
              Sound Settings
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mix interaction effects and victory chimes
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer transition-colors"
          aria-label="Close sound settings"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Master Global Sound Toggle */}
      <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F6F4EF] border border-slate-200">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900">
            Global Sound
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {!settings.masterEnabled
              ? 'All audio muted across the parlor'
              : !interactionActive && !victoryActive
                ? 'Active · both channels muted'
                : `Active · Interaction ${
                    interactionActive ? `${settings.interactionVolume}%` : 'Off'
                  } · Victory ${
                    victoryActive ? `${settings.victoryVolume}%` : 'Off'
                  }`}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.masterEnabled}
          onClick={handleToggleMaster}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            settings.masterEnabled
              ? 'bg-emerald-800 text-white border-emerald-800 hover:bg-emerald-900'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EAE6DC]'
          }`}
        >
          {settings.masterEnabled ? (
            <Volume2 className="w-3.5 h-3.5" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 text-slate-400" />
          )}
          {settings.masterEnabled ? 'On' : 'Off'}
        </button>
      </div>

      {/* Game Interaction Sounds Channel */}
      <div
        className={`space-y-2.5 pt-1 transition-opacity ${
          settings.masterEnabled ? 'opacity-100' : 'opacity-65'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Volume2 className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
              <span className="text-xs font-semibold text-slate-900">
                Game Interaction Sounds
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Clicks, piece snaps, flips, horns, and errors
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.interactionEnabled}
            onClick={handleToggleInteraction}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.interactionEnabled
                ? 'bg-emerald-800 text-white border-emerald-800 hover:bg-emerald-900'
                : 'bg-[#F6F4EF] text-slate-600 border-slate-200 hover:bg-[#EAE6DC]'
            }`}
          >
            {settings.interactionEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={settings.interactionVolume}
            onChange={(e) => {
              const vol = Number(e.target.value);
              onChange({
                ...settings,
                interactionVolume: vol,
                interactionEnabled: vol > 0 ? true : settings.interactionEnabled,
              });
            }}
            aria-label="Game interaction sounds volume"
            className="flex-1 h-2 bg-[#EAE6DC] rounded-lg appearance-none cursor-pointer accent-emerald-700 focus-visible:outline-2 focus-visible:outline-emerald-700"
          />
          <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums w-10 text-right shrink-0">
            {settings.interactionEnabled ? `${settings.interactionVolume}%` : 'Muted'}
          </span>
          <button
            type="button"
            disabled={!interactionActive}
            onClick={() => soundFx.previewInteraction(settings.interactionVolume)}
            className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] disabled:opacity-45 disabled:cursor-not-allowed border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Play sample interaction sound"
          >
            <Play className="w-3 h-3 text-emerald-800" />
            Test
          </button>
        </div>
      </div>

      <div className="border-t border-slate-100" />

      {/* Victory Sounds Channel */}
      <div
        className={`space-y-2.5 transition-opacity ${
          settings.masterEnabled ? 'opacity-100' : 'opacity-65'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Trophy className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="text-xs font-semibold text-slate-900">
                Victory Sounds
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Win fanfares, checkmates, and achievement chimes
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.victoryEnabled}
            onClick={handleToggleVictory}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.victoryEnabled
                ? 'bg-emerald-800 text-white border-emerald-800 hover:bg-emerald-900'
                : 'bg-[#F6F4EF] text-slate-600 border-slate-200 hover:bg-[#EAE6DC]'
            }`}
          >
            {settings.victoryEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={settings.victoryVolume}
            onChange={(e) => {
              const vol = Number(e.target.value);
              onChange({
                ...settings,
                victoryVolume: vol,
                victoryEnabled: vol > 0 ? true : settings.victoryEnabled,
              });
            }}
            aria-label="Victory sounds volume"
            className="flex-1 h-2 bg-[#EAE6DC] rounded-lg appearance-none cursor-pointer accent-emerald-700 focus-visible:outline-2 focus-visible:outline-emerald-700"
          />
          <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums w-10 text-right shrink-0">
            {settings.victoryEnabled ? `${settings.victoryVolume}%` : 'Muted'}
          </span>
          <button
            type="button"
            disabled={!victoryActive}
            onClick={() => soundFx.previewVictory(settings.victoryVolume)}
            className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-[#F6F4EF] hover:bg-[#EAE6DC] disabled:opacity-45 disabled:cursor-not-allowed border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Play sample victory fanfare"
          >
            <Play className="w-3 h-3 text-amber-600" />
            Test
          </button>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleReset}
          className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Defaults
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          Done
        </button>
      </div>
    </div>
  );
}
