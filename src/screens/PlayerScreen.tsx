import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../components/Text';
import * as Brightness from 'expo-brightness';
import * as ScreenOrientation from 'expo-screen-orientation';
import Storage from 'expo-sqlite/kv-store';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Open from '../../modules/transfer/open';
import PlayerView from '../components/player/PlayerView';
import VlcPlayerView from '../components/player/VlcPlayerView';
import { useVideoLibrary } from '../context/VideoLibraryContext';
import type { RootStackParamList } from '../navigation/types';
import type { VideoItem } from '../types/media';
import { addHistory } from '../utils/historyStore';

type Props = NativeStackScreenProps<RootStackParamList, 'Player'>;

const MODES = ['auto', 'sensor', 'landscape', 'portrait'] as const;
type RotateMode = (typeof MODES)[number];

const LABELS: Record<RotateMode, string> = {
  auto: 'Rotate: Auto (match video)',
  sensor: 'Rotate: Follow phone',
  landscape: 'Landscape lock',
  portrait: 'Portrait lock',
};

const MODE_KEY = 'rotate-mode';

function savedMode(): RotateMode {
  const saved = Storage.getItemSync(MODE_KEY);
  return MODES.find((m) => m === saved) ?? 'auto';
}

async function applyRotation(mode: RotateMode, uri: string, isActive: () => boolean) {
  const { OrientationLock } = ScreenOrientation;
  let target: ScreenOrientation.OrientationLock | null = null;

  if (mode === 'sensor') target = OrientationLock.ALL;
  if (mode === 'landscape') target = OrientationLock.LANDSCAPE;
  if (mode === 'portrait') target = OrientationLock.PORTRAIT_UP;

  if (mode === 'auto') {
    const shape = await Open.videoShape(uri).catch(() => null);
    if (shape === 'landscape') target = OrientationLock.LANDSCAPE;
    if (shape === 'portrait') target = OrientationLock.PORTRAIT_UP;
  }

  if (!isActive()) return;
  if (target === null) await ScreenOrientation.unlockAsync();
  else await ScreenOrientation.lockAsync(target);
}

export default function PlayerScreen({ route, navigation }: Props) {
  const { videos } = useVideoLibrary();
  const { videoId, external, queue } = route.params;
  const brightnessRef = useRef(0.5);
  const [mode, setMode] = useState<RotateMode>(savedMode);
  // jin videos ke liye VLC engine chahiye
  const [vlc, setVlc] = useState<Record<string, { reason: string | null; start: number }>>({});

  // "Open with" se aayi video library me nahi hoti
  const externalVideo = useMemo<VideoItem | undefined>(
    () =>
      external
        ? {
            id: videoId,
            uri: external.uri,
            filename: external.name,
            duration: 0,
            date: 0,
            folderId: '',
            folderName: '',
          }
        : undefined,
    [videoId, external],
  );

  const video = externalVideo ?? videos.find((v) => v.id === videoId);
  const siblings: VideoItem[] =
    !video || externalVideo
      ? []
      : queue
        ? queue
            .map((id) => videos.find((v) => v.id === id))
            .filter((v): v is VideoItem => !!v)
        : videos.filter((v) => v.folderId === video.folderId);
  const index = siblings.findIndex((v) => v.id === video?.id);
  const prev = index > 0 ? siblings[index - 1] : undefined;
  const next = index >= 0 ? siblings[index + 1] : undefined;
  const uri = video?.uri;

  useEffect(() => {
    if (!external) addHistory(videoId);
  }, [videoId, external]);

  useEffect(() => {
    Brightness.getBrightnessAsync().then((value) => {
      if (value >= 0) brightnessRef.current = value;
    });

    return () => {
      ScreenOrientation.unlockAsync();
      Brightness.restoreSystemBrightnessAsync();
    };
  }, []);

  useEffect(() => {
    if (!uri) return;
    let active = true;
    applyRotation(mode, uri, () => active).catch(() => {});
    return () => {
      active = false;
    };
  }, [mode, uri]);

  const rotate = () => {
    const nextMode = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
    setMode(nextMode);
    Storage.setItemSync(MODE_KEY, nextMode);
    return LABELS[nextMode];
  };

  if (!video) {
    return (
      <View style={styles.center}>
        <Text style={styles.text}>Video not found</Text>
      </View>
    );
  }

  const common = {
    video,
    hasPrev: !!prev,
    hasNext: !!next,
    onPrev: () => prev && navigation.setParams({ videoId: prev.id }),
    onNext: () => next && navigation.setParams({ videoId: next.id }),
    onBack: () => navigation.goBack(),
    onRotate: rotate,
  };
  const fallback = vlc[video.id];

  if (fallback) {
    return (
      <VlcPlayerView
        key={video.id}
        {...common}
        startAt={fallback.start}
        reason={fallback.reason}
      />
    );
  }

  return (
    <PlayerView
      key={video.id}
      {...common}
      brightnessRef={brightnessRef}
      onFirst={() => siblings[0] && navigation.setParams({ videoId: siblings[0].id })}
      onUseVlc={(reason, start) =>
        setVlc((all) => ({ ...all, [video.id]: { reason, start } }))
      }
    />
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000',
  },
  text: { color: '#fff' },
});