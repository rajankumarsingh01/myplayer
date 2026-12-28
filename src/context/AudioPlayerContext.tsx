import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useEventListener } from 'expo';
import { createVideoPlayer, type VideoPlayer } from 'expo-video';
import type { AudioTrack } from '../types/audio';
import { useSound } from '../utils/soundStore';

export type RepeatMode = 'off' | 'all' | 'one';

type AudioPlayerValue = {
  player: VideoPlayer;
  track: AudioTrack | null;
  playing: boolean;
  error: string | null;
  repeat: RepeatMode;
  sleepUntil: number | null;
  sleepAtEnd: boolean;
  playList: (list: AudioTrack[], start: number) => void;
  toggle: () => void;
  pause: () => void;
  next: () => void;
  prev: () => void;
  cycleRepeat: () => void;
  setSleep: (option: number | 'end' | null) => void;
};

// Ek hi player poore app ke liye, taaki screen badalne par gaana na ruke
let shared: VideoPlayer | null = null;

function getPlayer() {
  if (!shared) {
    shared = createVideoPlayer(null);
    shared.timeUpdateEventInterval = 0.5;
    shared.staysActiveInBackground = true;
  }
  return shared;
}

const AudioPlayerContext = createContext<AudioPlayerValue | null>(null);

export function AudioPlayerProvider({ children }: { children: ReactNode }) {
  const [player] = useState(getPlayer);
  useSound(player);
  const [track, setTrack] = useState<AudioTrack | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [sleepUntil, setSleepUntil] = useState<number | null>(null);
  const [sleepAtEnd, setSleepAtEnd] = useState(false);

  const queueRef = useRef<AudioTrack[]>([]);
  const indexRef = useRef(0);
  const loadIdRef = useRef(0);

  const load = useCallback(
    async (index: number) => {
      const item = queueRef.current[index];
      if (!item) return;

      indexRef.current = index;
      setTrack(item);
      setError(null);
      const loadId = ++loadIdRef.current;

      try {
        await player.replaceAsync({
          uri: item.uri,
          metadata: { title: item.title },
        });
        if (loadId !== loadIdRef.current) return;
        player.showNowPlayingNotification = true;
        player.play();
      } catch {
        setError('Yeh gaana nahi chal paaya');
      }
    },
    [player],
  );

  const playList = useCallback(
    (list: AudioTrack[], start: number) => {
      queueRef.current = list;
      load(start);
    },
    [load],
  );

  const pause = useCallback(() => {
    loadIdRef.current += 1;
    player.pause();
    player.showNowPlayingNotification = false;
  }, [player]);

  const toggle = useCallback(() => {
    if (player.playing) {
      player.pause();
      return;
    }
    player.showNowPlayingNotification = true;
    if (player.duration > 0 && player.currentTime >= player.duration - 0.5) {
      player.replay();
    }
    player.play();
  }, [player]);

  const next = useCallback(() => {
    const length = queueRef.current.length;
    if (length) load((indexRef.current + 1) % length);
  }, [load]);

  const prev = useCallback(() => {
    const length = queueRef.current.length;
    if (!length) return;
    if (player.currentTime > 3) player.currentTime = 0;
    else load((indexRef.current - 1 + length) % length);
  }, [load, player]);

  const cycleRepeat = useCallback(() => {
    setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
  }, []);

  const setSleep = useCallback((option: number | 'end' | null) => {
    setSleepAtEnd(option === 'end');
    setSleepUntil(
      typeof option === 'number' ? Date.now() + option * 60000 : null,
    );
  }, []);

  useEventListener(player, 'playingChange', ({ isPlaying }) => {
    setPlaying(isPlaying);
  });

  // Screen band hone par JS timer ruk sakta hai,
  // isliye sleep timer player ke event se check hota hai
  useEventListener(player, 'timeUpdate', () => {
    if (sleepUntil && Date.now() >= sleepUntil) {
      player.pause();
      setSleepUntil(null);
    }
  });

  useEventListener(player, 'playToEnd', () => {
    if (sleepAtEnd) {
      setSleepAtEnd(false);
      return;
    }
    if (repeat === 'one') {
      player.replay();
      player.play();
      return;
    }
    const isLast = indexRef.current >= queueRef.current.length - 1;
    if (!isLast || repeat === 'all') next();
  });

  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') setError('Yeh gaana nahi chal paaya');
  });

  const value = useMemo(
    () => ({
      player,
      track,
      playing,
      error,
      repeat,
      sleepUntil,
      sleepAtEnd,
      playList,
      toggle,
      pause,
      next,
      prev,
      cycleRepeat,
      setSleep,
    }),
    [
      player,
      track,
      playing,
      error,
      repeat,
      sleepUntil,
      sleepAtEnd,
      playList,
      toggle,
      pause,
      next,
      prev,
      cycleRepeat,
      setSleep,
    ],
  );

  return (
    <AudioPlayerContext.Provider value={value}>
      {children}
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayer() {
  const value = useContext(AudioPlayerContext);
  if (!value) throw new Error('AudioPlayerProvider missing');
  return value;
}