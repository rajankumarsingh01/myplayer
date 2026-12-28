import { useEffect, useSyncExternalStore } from 'react';
import { useEventListener } from 'expo';
import Storage from 'expo-sqlite/kv-store';
import type { VideoPlayer } from 'expo-video';
import Effects from '../../modules/transfer/effects';

export const BANDS = ['60 Hz', '230 Hz', '910 Hz', '3.6 kHz', '14 kHz'];

export const PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0],
  Bass: [7, 4, 0, 0, 0],
  Vocal: [-2, 0, 4, 3, 0],
  Treble: [0, 0, 0, 4, 6],
  Movie: [4, 2, 0, 3, 3],
};

type Sound = {
  boost: number; // 0..100, sirf app khuli rehne tak
  preset: string;
  gains: number[];
  failed: boolean;
};

const KEY = 'equalizer';

function load(): Sound {
  const base = { boost: 0, preset: 'Flat', gains: PRESETS.Flat, failed: false };
  try {
    return { ...base, ...JSON.parse(Storage.getItemSync(KEY) ?? '{}') };
  } catch {
    return base;
  }
}

let state = load();
const listeners = new Set<() => void>();

function update(patch: Partial<Sound>) {
  state = { ...state, ...patch };
  Storage.setItemSync(KEY, JSON.stringify({ preset: state.preset, gains: state.gains }));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getSound = () => state;

export function setBoost(boost: number) {
  if (boost !== state.boost) update({ boost });
}

export const setPreset = (preset: string) => update({ preset, gains: PRESETS[preset] });

export function setGain(band: number, value: number) {
  const gains = state.gains.map((g, i) => (i === band ? value : g));
  update({ preset: 'Custom', gains });
}

export async function applySound(player: VideoPlayer) {
  let ok = false;
  try {
    ok = await Effects.apply(player, state.boost, state.gains);
  } catch {
    ok = false;
  }
  if (ok === state.failed) update({ failed: !ok });
}

export function useSound(player: VideoPlayer) {
  const sound = useSyncExternalStore(subscribe, getSound);

  useEffect(() => {
    if (player.playing) applySound(player);
  }, [player, sound.boost, sound.gains]);

  useEventListener(player, 'playingChange', ({ isPlaying }) => {
    if (isPlaying) applySound(player);
  });

  return sound;
}