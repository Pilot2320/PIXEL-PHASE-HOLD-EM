import { GameState } from '../engine/types';

export interface AudioSettings {
  muted: boolean;
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
}

const STORAGE_KEY = 'pixel_phase_holdem_audio_v1';

export function loadAudioSettings(): AudioSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AudioSettings>;
      return {
        muted: Boolean(parsed.muted),
        musicVolume:
          typeof parsed.musicVolume === 'number'
            ? Math.max(0, Math.min(1, parsed.musicVolume))
            : 0.48,
        sfxVolume:
          typeof parsed.sfxVolume === 'number'
            ? Math.max(0, Math.min(1, parsed.sfxVolume))
            : 0.78,
      };
    }
  } catch {
    // ignore storage errors in restricted environments
  }
  return {
    muted: false,
    musicVolume: 0.48,
    sfxVolume: 0.78,
  };
}

export function saveAudioSettings(settings: AudioSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

/**
 * Computes dynamic music intensity (0.0 = calm ambient .. 1.0 = full boss/high-stakes overdrive)
 * based on game mode, pot threshold (600 for 1000-stack modes, 2000 for 5000-stack Throne Carnage),
 * tournament blind escalation, and all-in showdowns.
 */
export function computeMusicIntensity(state: GameState | null): number {
  // Main menu attract mode: calm atmospheric motif
  if (!state) {
    return 0.12;
  }

  if (state.matchStatus === 'victory' || state.matchStatus === 'defeat') {
    return 0.1;
  }

  const isThroneCarnage = state.mode.id === 'throne_carnage';
  const isBloodMoon = Boolean(state.mode.blindDoubleEveryHands);

  // Base tension floor per mode
  let base = 0.08;
  if (isBloodMoon) {
    // Tournament always carries an underlying sense of urgency that rises with blind levels
    base = Math.min(0.55, 0.28 + (state.blindLevel - 1) * 0.09);
  } else if (isThroneCarnage) {
    base = 0.16;
  }

  // Any active all-in runout or un-folded all-in contender spikes tension immediately
  const someoneAllIn =
    !state.isHandComplete &&
    (state.isAllInRunout ||
      state.seats.some((s) => !s.eliminated && !s.folded && s.allIn));
  if (someoneAllIn) {
    return 1.0;
  }

  // Pot-driven ramp-up thresholds:
  // - Throne Carnage (5000 stacks): ramps up starting at 2000 pot, maxes at 3800+
  // - Classic & Blood Moon (1000 stacks): ramps up starting at 600 pot, maxes at 1100+
  const rampThreshold = isThroneCarnage ? 2000 : 600;
  const fullOverdrivePot = isThroneCarnage ? 3800 : 1100;

  if (state.pot < rampThreshold) {
    // Subtle pre-threshold warmth as pot approaches threshold
    const preProgress = (state.pot / rampThreshold) * 0.18;
    return Math.min(0.58, base + preProgress);
  }

  const overProgress = Math.min(
    1,
    (state.pot - rampThreshold) / Math.max(1, fullOverdrivePot - rampThreshold)
  );
  const potIntensity = 0.68 + overProgress * 0.32;
  return Math.max(base, Math.min(1, potIntensity));
}
