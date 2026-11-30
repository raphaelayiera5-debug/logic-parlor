export interface SoundSettings {
  masterEnabled: boolean;
  interactionEnabled: boolean;
  interactionVolume: number;
  victoryEnabled: boolean;
  victoryVolume: number;
}

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  masterEnabled: true,
  interactionEnabled: true,
  interactionVolume: 80,
  victoryEnabled: true,
  victoryVolume: 85,
};

const SOUND_SETTINGS_KEY = 'logicparlor_sound_settings_v1';

function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function loadSoundSettings(): SoundSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_SOUND_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SOUND_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SOUND_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<SoundSettings>;
    return {
      masterEnabled:
        typeof parsed.masterEnabled === 'boolean'
          ? parsed.masterEnabled
          : DEFAULT_SOUND_SETTINGS.masterEnabled,
      interactionEnabled:
        typeof parsed.interactionEnabled === 'boolean'
          ? parsed.interactionEnabled
          : DEFAULT_SOUND_SETTINGS.interactionEnabled,
      interactionVolume: clampVolume(
        parsed.interactionVolume,
        DEFAULT_SOUND_SETTINGS.interactionVolume
      ),
      victoryEnabled:
        typeof parsed.victoryEnabled === 'boolean'
          ? parsed.victoryEnabled
          : DEFAULT_SOUND_SETTINGS.victoryEnabled,
      victoryVolume: clampVolume(
        parsed.victoryVolume,
        DEFAULT_SOUND_SETTINGS.victoryVolume
      ),
    };
  } catch {
    return { ...DEFAULT_SOUND_SETTINGS };
  }
}

export function saveSoundSettings(settings: SoundSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage restrictions
  }
}

let activeSettings: SoundSettings = loadSoundSettings();

export function getSoundSettings(): SoundSettings {
  return { ...activeSettings };
}

export function setSoundSettings(next: SoundSettings): SoundSettings {
  activeSettings = {
    masterEnabled: Boolean(next.masterEnabled),
    interactionEnabled: Boolean(next.interactionEnabled),
    interactionVolume: clampVolume(
      next.interactionVolume,
      DEFAULT_SOUND_SETTINGS.interactionVolume
    ),
    victoryEnabled: Boolean(next.victoryEnabled),
    victoryVolume: clampVolume(
      next.victoryVolume,
      DEFAULT_SOUND_SETTINGS.victoryVolume
    ),
  };
  saveSoundSettings(activeSettings);
  return { ...activeSettings };
}

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  delay = 0
) {
  if (gainPeak <= 0.0002) return;
  const ctx = getContext();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(
    Math.max(0.0005, gainPeak),
    start + 0.012
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function getInteractionGainScale(callerEnabled: boolean): number {
  if (
    !callerEnabled ||
    !activeSettings.masterEnabled ||
    !activeSettings.interactionEnabled
  ) {
    return 0;
  }
  return activeSettings.interactionVolume / 100;
}

function getVictoryGainScale(callerEnabled: boolean): number {
  if (
    !callerEnabled ||
    !activeSettings.masterEnabled ||
    !activeSettings.victoryEnabled
  ) {
    return 0;
  }
  return activeSettings.victoryVolume / 100;
}

export const soundFx = {
  click(enabled: boolean) {
    const scale = getInteractionGainScale(enabled);
    if (scale <= 0) return;
    playTone(440, 0.06, 'triangle', 0.06 * scale);
  },
  snap(enabled: boolean) {
    const scale = getInteractionGainScale(enabled);
    if (scale <= 0) return;
    playTone(523.25, 0.08, 'sine', 0.09 * scale, 0);
    playTone(659.25, 0.12, 'sine', 0.08 * scale, 0.04);
  },
  flip(enabled: boolean) {
    const scale = getInteractionGainScale(enabled);
    if (scale <= 0) return;
    playTone(360, 0.07, 'sine', 0.05 * scale);
  },
  match(enabled: boolean) {
    const scale = getInteractionGainScale(enabled);
    if (scale <= 0) return;
    playTone(587.33, 0.09, 'triangle', 0.07 * scale, 0);
    playTone(880, 0.15, 'triangle', 0.07 * scale, 0.06);
  },
  error(enabled: boolean) {
    const scale = getInteractionGainScale(enabled);
    if (scale <= 0) return;
    playTone(190, 0.14, 'sawtooth', 0.04 * scale);
  },
  horn(enabled: boolean) {
    const scale = getInteractionGainScale(enabled);
    if (scale <= 0) return;
    playTone(349.23, 0.08, 'triangle', 0.04 * scale, 0);
    playTone(440, 0.1, 'triangle', 0.04 * scale, 0.07);
  },
  victory(enabled: boolean) {
    const scale = getVictoryGainScale(enabled);
    if (scale <= 0) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      playTone(n, 0.24, 'triangle', 0.08 * scale, idx * 0.09);
    });
  },
  previewInteraction(volume = activeSettings.interactionVolume) {
    const scale = Math.max(0, Math.min(100, volume)) / 100;
    if (scale <= 0) return;
    playTone(523.25, 0.08, 'sine', 0.09 * scale, 0);
    playTone(659.25, 0.12, 'sine', 0.08 * scale, 0.04);
  },
  previewVictory(volume = activeSettings.victoryVolume) {
    const scale = Math.max(0, Math.min(100, volume)) / 100;
    if (scale <= 0) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      playTone(n, 0.24, 'triangle', 0.08 * scale, idx * 0.09);
    });
  },
};

