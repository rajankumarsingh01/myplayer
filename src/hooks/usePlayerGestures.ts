import { useRef, type RefObject } from 'react';
import { useWindowDimensions } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import * as Brightness from 'expo-brightness';
import type { VideoPlayer } from 'expo-video';
import { formatDuration } from '../utils/format';

type Options = {
  player: VideoPlayer;
  locked: boolean;
  positionRef: RefObject<number>;
  durationRef: RefObject<number>;
  brightnessRef: RefObject<number>;
  onTap: () => void;
  onSeek: (time: number) => void;
  onFeedback: (text: string | null, autoHide?: boolean) => void;
};

type Drag = {
  mode: 'seek' | 'volume' | 'brightness' | null;
  startValue: number;
  target: number;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function usePlayerGestures({
  player,
  locked,
  positionRef,
  durationRef,
  brightnessRef,
  onTap,
  onSeek,
  onFeedback,
}: Options) {
  const { width, height } = useWindowDimensions();
  const drag = useRef<Drag>({ mode: null, startValue: 0, target: 0 });
  const startX = useRef(0);

  const pan = Gesture.Pan()
    .runOnJS(true)
    .enabled(!locked)
    .maxPointers(1)
    .minDistance(20)
    .onBegin((e) => {
      startX.current = e.x;
      drag.current = { mode: null, startValue: 0, target: 0 };
    })
    .onUpdate((e) => {
      const d = drag.current;

      if (!d.mode) {
        if (Math.abs(e.translationX) > Math.abs(e.translationY)) {
          d.mode = 'seek';
          d.startValue = positionRef.current;
        } else if (startX.current < width / 2) {
          d.mode = 'brightness';
          d.startValue = brightnessRef.current;
        } else {
          d.mode = 'volume';
          d.startValue = player.volume;
        }
      }

      if (d.mode === 'seek') {
        const change = (e.translationX / width) * 90;
        d.target = clamp(d.startValue + change, 0, durationRef.current);
        const sign = d.target >= d.startValue ? '+' : '-';
        const diff = formatDuration(Math.abs(d.target - d.startValue));
        onFeedback(`${formatDuration(d.target)}  (${sign}${diff})`);
        return;
      }

      const value = clamp(d.startValue - e.translationY / (height * 0.7), 0, 1);
      const percent = `${Math.round(value * 100)}%`;

      if (d.mode === 'volume') {
        player.volume = value;
        onFeedback(`Volume ${percent}`);
      } else {
        brightnessRef.current = value;
        Brightness.setBrightnessAsync(value);
        onFeedback(`Brightness ${percent}`);
      }
    })
    .onFinalize(() => {
      const d = drag.current;
      if (!d.mode) return;
      if (d.mode === 'seek') onSeek(d.target);
      d.mode = null;
      onFeedback(null);
    });

  const doubleTap = Gesture.Tap()
    .runOnJS(true)
    .enabled(!locked)
    .numberOfTaps(2)
    .onEnd((e, success) => {
      if (!success) return;
      const step = e.x < width / 2 ? -10 : 10;
      onSeek(positionRef.current + step);
      onFeedback(step > 0 ? '+10 sec' : '-10 sec', true);
    });

  const singleTap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((_e, success) => {
      if (success) onTap();
    });

  return Gesture.Race(pan, Gesture.Exclusive(doubleTap, singleTap));
}