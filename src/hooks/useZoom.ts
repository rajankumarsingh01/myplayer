import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, useWindowDimensions } from 'react-native';

const MAX_ZOOM = 5;

const clamp = (value: number, limit: number) =>
  Math.min(limit, Math.max(-limit, value));

export function useZoom() {
  const { width, height } = useWindowDimensions();
  const [values] = useState(() => ({
    scale: new Animated.Value(1),
    x: new Animated.Value(0),
    y: new Animated.Value(0),
  }));
  const current = useRef({ scale: 1, x: 0, y: 0 });
  const [zoomed, setZoomed] = useState(false);

  const set = useCallback(
    (scale: number, x: number, y: number) => {
      const s = Math.min(MAX_ZOOM, Math.max(1, scale));
      const next = {
        scale: s,
        x: clamp(x, ((s - 1) * width) / 2),
        y: clamp(y, ((s - 1) * height) / 2),
      };
      current.current = next;
      values.scale.setValue(next.scale);
      values.x.setValue(next.x);
      values.y.setValue(next.y);
      setZoomed(s > 1.01);
    },
    [width, height, values],
  );

  const get = useCallback(() => current.current, []);
  const reset = useCallback(() => set(1, 0, 0), [set]);

  // phone ghoomne par zoom wapas normal
  useEffect(() => {
    reset();
  }, [reset]);

  return { values, zoomed, get, set, reset };
}

export type Zoom = ReturnType<typeof useZoom>;