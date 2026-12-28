import { useRef, type RefObject } from 'react';
import { useWindowDimensions } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import * as Brightness from 'expo-brightness';
import type { VideoPlayer } from 'expo-video';
import { formatDuration } from '../utils/format';
import { getSound, setBoost } from '../utils/soundStore';
import type { Zoom } from './useZoom';

type Options = {
  player: VideoPlayer;
  locked: boolean;
  zoom: Zoom;
  positionRef: RefObject<number>;
  durationRef: RefObject<number>;
  brightnessRef: RefObject<number>;
  onTap: () => void;
  onSeek: (time: number) => void;
  onFeedback: (text: string | null, autoHide?: boolean) => void;
};

type Drag = {
  mode: 'seek' | 'volume' | 'brightness' | 'move' | null;
  startValue: number;
  target: number;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function usePlayerGestures({
  player,
  locked,
  zoom,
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
  const zoomStart = useRef({ scale: 1, x: 0, y: 0 });

  const pinch = Gesture.Pinch()
    .runOnJS(true)
    .enabled(!locked)
    .onStart(() => {
      zoomStart.current = zoom.get();
    })
    .onUpdate((e) => {
      const start = zoomStart.current;
      const scale = clamp(start.scale * e.scale, 1, 5);
      const ratio = scale / start.scale;
      zoom.set(scale, start.x * ratio, start.y * ratio);
      onFeedback(`Zoom ${Math.round(scale * 100)}%`);
    })
    .onEnd(() => onFeedback(null));

  const pan = Gesture.Pan()
    .runOnJS(true)
    .enabled(!locked)
    .maxPointers(1)
    .minDistance(20)
    .onBegin((e) => {
      startX.current = e.x;
      drag.current = { mode: null, startValue: 0, target: 0 };
      zoomStart.current = zoom.get();
    })
    .onUpdate((e) => {
      const d = drag.current;

      if (!d.mode) {
        if (zoom.get().scale > 1.01) {
          d.mode = 'move';
        } else if (Math.abs(e.translationX) > Math.abs(e.translationY)) {
          d.mode = 'seek';
          d.startValue = positionRef.current;
        } else if (startX.current < width / 2) {
          d.mode = 'brightness';
          d.startValue = brightnessRef.current;
        } else {
          d.mode = 'volume';
          d.startValue = player.volume >= 1 ? 1 + getSound().boost / 100 : player.volume;
        }
      }

      if (d.mode === 'move') {
        const start = zoomStart.current;
        zoom.set(start.scale, start.x + e.translationX, start.y + e.translationY);
        return;
      }

      if (d.mode === 'seek') {
        const change = (e.translationX / width) * 90;
        d.target = clamp(d.startValue + change, 0, durationRef.current);
        const sign = d.target >= d.startValue ? '+' : '-';
        const diff = formatDuration(Math.abs(d.target - d.startValue));
        onFeedback(`${formatDuration(d.target)}  (${sign}${diff})`);
        return;
      }

      const max = d.mode === 'volume' ? 2 : 1;
      const value = clamp(d.startValue - e.translationY / (height * 0.7), 0, max);
      const percent = `${Math.round(value * 100)}%`;

      if (d.mode === 'volume') {
        player.volume = Math.min(1, value);
        setBoost(Math.round((Math.max(0, value - 1) * 100) / 5) * 5);
        onFeedback(`Volume ${percent}`);
      } else {
        brightnessRef.current = value;
        Brightness.setBrightnessAsync(value);
        onFeedback(`Brightness ${percent}`);
      }
    })
    .onFinalize((_e, success) => {
      const d = drag.current;
      if (!d.mode) return;
      if (success && d.mode === 'seek') onSeek(d.target);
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

  return Gesture.Race(pinch, pan, Gesture.Exclusive(doubleTap, singleTap));
}