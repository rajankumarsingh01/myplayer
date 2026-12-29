import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../Text';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

export type Option = { key: string; label: string; selected: boolean };

type Props = {
  title: string;
  options: Option[];
  empty?: string;
  onSelect: (key: string) => void;
  onClose: () => void;
};

export default function OptionPanel(props: Props) {
  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <Text style={styles.title}>{props.title}</Text>
        <Pressable onPress={props.onClose} hitSlop={12}>
          <Ionicons name="close" size={22} color="#fff" />
        </Pressable>
      </View>

      <ScrollView>
        {props.options.length === 0 && <Text style={styles.text}>{props.empty}</Text>}
        {props.options.map((option) => (
          <Pressable
            key={option.key}
            style={styles.row}
            onPress={() => props.onSelect(option.key)}
          >
            <Text style={[styles.text, option.selected && styles.selected]}>
              {option.label}
            </Text>
            {option.selected && (
              <Ionicons name="checkmark" size={20} color={colors.primary} />
            )}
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
    width: 300,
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  text: { color: '#fff', fontSize: 14 },
  selected: { color: colors.primary, fontWeight: '600' },
});