import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { colors } from '../theme/colors';

type Props = {
  onOpen: () => void;
  bottomInset?: boolean;
};

export default function MiniPlayer({ onOpen, bottomInset = true }: Props) {
  const { track, playing, toggle, next } = useAudioPlayer();
  const insets = useSafeAreaInsets();
  if (!track) return null;

  return (
    <Pressable
      style={[styles.bar, { paddingBottom: 12 + (bottomInset ? insets.bottom : 0) }]}
      onPress={onOpen}
    >
      <Ionicons name="musical-notes" size={22} color={colors.primary} />
      <Text style={styles.title} numberOfLines={1}>
        {track.title}
      </Text>
      <Pressable onPress={toggle} hitSlop={12}>
        <Ionicons name={playing ? 'pause' : 'play'} size={26} color={colors.text} />
      </Pressable>
      <Pressable onPress={next} hitSlop={12}>
        <Ionicons name="play-skip-forward" size={24} color={colors.text} />
      </Pressable>
    </Pressable>
  );
}

// Tabs par mini player tab bar ke upar lagta hai (Tabs.tsx)
export function miniPlayerLayout({ children, route, navigation }: any) {
  const hidden = ['Tabs', 'Player', 'NowPlaying'].includes(route.name);
  return (
    <View style={styles.fill}>
      <View style={styles.fill}>{children}</View>
      {!hidden && <MiniPlayer onOpen={() => navigation.navigate('NowPlaying')} />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  title: { flex: 1, color: colors.text, fontSize: 14 },
});