import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import type { VideoItem } from '../types/media';
import { formatDate, formatDuration } from '../utils/format';

type Props = {
  video: VideoItem;
  onPress: () => void;
};

export default function VideoRow({ video, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.thumbBox}>
        <Ionicons name="film-outline" size={24} color={colors.muted} />
        <Image
          source={{ uri: video.uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          recyclingKey={video.id}
        />
        <Text style={styles.duration}>{formatDuration(video.duration)}</Text>
      </View>
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={2}>
          {video.filename}
        </Text>
        <Text style={styles.meta}>{formatDate(video.date)}</Text>
      </View>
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
  thumbBox: {
    width: 128,
    height: 72,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  duration: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    paddingHorizontal: 4,
    borderRadius: 4,
    fontSize: 11,
    color: '#fff',
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  info: { flex: 1, justifyContent: 'center' },
  name: { color: colors.text, fontSize: 15 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 4 },
});