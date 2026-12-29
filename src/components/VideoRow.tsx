import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import type { VideoItem } from '../types/media';
import { formatDate, formatDuration } from '../utils/format';
import { getPosition } from '../utils/playbackStore';
import { memo, useEffect, useRef, useState } from 'react';

// ek saath sirf 2 thumbnail banao, warna phone atakta hai
const MAX_LOADING = 2;
let loading = 0;
const waiting: (() => void)[] = [];

function requestSlot(start: () => void) {
  let started = false;
  let done = false;
  const run = () => {
    started = true;
    loading += 1;
    start();
  };

  if (loading < MAX_LOADING) run();
  else waiting.push(run);

  return () => {
    if (done) return;
    done = true;
    if (started) {
      loading -= 1;
      waiting.shift()?.();
    } else {
      const index = waiting.indexOf(run);
      if (index >= 0) waiting.splice(index, 1);
    }
  };
}

const ThumbImage = memo(function ThumbImage({ uri, id }: { uri: string; id: string }) {
  const [allowed, setAllowed] = useState(false);
  const release = useRef<(() => void) | null>(null);

  useEffect(() => {
    let guard: ReturnType<typeof setTimeout> | undefined;
    // tez scroll me nikal jaane wale thumbnail shuru hi mat karo
    const delay = setTimeout(() => {
      release.current = requestSlot(() => {
        setAllowed(true);
        guard = setTimeout(() => release.current?.(), 8000);
      });
    }, 150);

    return () => {
      clearTimeout(delay);
      if (guard) clearTimeout(guard);
      release.current?.();
    };
  }, [uri]);

  if (!allowed) return null;

  return (
    <Image
      source={{ uri }}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      cachePolicy="memory-disk"
      priority="low"
      recyclingKey={id}
      onLoad={() => release.current?.()}
      onError={() => release.current?.()}
    />
  );
});

export function Thumbnail({ video }: { video: VideoItem }) {
  const watched = video.duration > 0 ? getPosition(video.id) / video.duration : 0;

  return (
    <View style={styles.thumbBox}>
      <Ionicons name="film-outline" size={24} color={colors.muted} />
      <ThumbImage uri={video.uri} id={video.id} />
      <Text style={styles.duration}>{formatDuration(video.duration)}</Text>
      {watched > 0 && (
        <View style={styles.track}>
          <View style={[styles.progress, { width: `${Math.min(1, watched) * 100}%` }]} />
        </View>
      )}
    </View>
  );
}

type Props = {
  video: VideoItem;
  onPress: () => void;
  onMenu: () => void;
};

export default function VideoRow({ video, onPress, onMenu }: Props) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onMenu}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.listThumb}>
        <Thumbnail video={video} />
      </View>
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={2}>
          {video.filename}
        </Text>
        <Text style={styles.meta}>{formatDate(video.date)}</Text>
      </View>
      <Pressable onPress={onMenu} hitSlop={12} style={styles.menu}>
        <Ionicons name="ellipsis-vertical" size={20} color={colors.muted} />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  pressed: { opacity: 0.6 },
  listThumb: { width: 128 },
  thumbBox: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  duration: {
    position: 'absolute',
    right: 4,
    bottom: 6,
    paddingHorizontal: 4,
    borderRadius: 4,
    fontSize: 11,
    color: '#fff',
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  track: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  progress: { height: 3, backgroundColor: colors.primary },
  info: { flex: 1, justifyContent: 'center' },
  menu: { justifyContent: 'center' },
  name: { color: colors.text, fontSize: 15 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 4 },
});