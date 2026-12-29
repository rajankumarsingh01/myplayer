import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../Text';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

export type Tile = {
  key: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  active?: boolean;
  onPress: () => void;
};

type Props = {
  tiles: Tile[];
  onClose: () => void;
};

export default function MorePanel({ tiles, onClose }: Props) {
  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <Text style={styles.title}>More</Text>
        <Pressable onPress={onClose} hitSlop={12}>
          <Ionicons name="close" size={22} color="#fff" />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.grid}>
        {tiles.map((tile) => (
          <Pressable key={tile.key} style={styles.tile} onPress={tile.onPress}>
            <Ionicons
              name={tile.icon}
              size={26}
              color={tile.active ? colors.primary : '#fff'}
            />
            <Text style={[styles.label, tile.active && styles.active]}>{tile.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    top: '12%',
    alignSelf: 'center',
    width: 320,
    maxHeight: '76%',
    gap: 8,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { color: '#fff', fontSize: 16, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { width: '33.33%', alignItems: 'center', gap: 6, paddingVertical: 14 },
  label: { color: '#fff', fontSize: 12, textAlign: 'center' },
  active: { color: colors.primary },
});