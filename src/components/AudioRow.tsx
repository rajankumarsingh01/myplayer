import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import type { AudioTrack } from '../types/audio';
import { formatDuration } from '../utils/format';

type Props = {
  item: AudioTrack;
  active: boolean;
  onPress: () => void;
  onMenu: () => void;
};

export default function AudioRow({ item, active, onPress, onMenu }: Props) {
  return (
    <Pressable style={styles.row} onPress={onPress} onLongPress={onMenu}>
      <View style={[styles.art, active && styles.artActive]}>
        <Ionicons
          name="musical-note"
          size={22}
          color={active ? colors.onPrimary : colors.primary}
        />
      </View>
      <View style={styles.info}>
        <Text style={[styles.title, active && styles.active]} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.meta}>{formatDuration(item.duration)}</Text>
      </View>
      <Pressable onPress={onMenu} hitSlop={12}>
        <Ionicons name="ellipsis-vertical" size={20} color={colors.muted} />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  art: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  artActive: { backgroundColor: colors.primary },
  info: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: 15 },
  active: { color: colors.primary },
  meta: { color: colors.muted, fontSize: 12 },
});