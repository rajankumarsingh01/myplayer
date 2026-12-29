import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../Text';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import type { Option } from './OptionPanel';

type Props = {
  tracks: Option[];
  onSelectTrack: (key: string) => void;
  loaded: boolean;
  offset: number;
  error: string | null;
  onPick: () => void;
  onShift: (seconds: number) => void;
  onRemove: () => void;
  onClose: () => void;
};

export default function SubtitlePanel(props: Props) {
  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <Text style={styles.title}>Subtitles</Text>
        <Pressable onPress={props.onClose} hitSlop={12}>
          <Ionicons name="close" size={22} color="#fff" />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {props.tracks.length > 1 && (
          <>
            <Text style={styles.heading}>Built into the video</Text>
            {props.tracks.map((track) => (
              <Pressable
                key={track.key}
                style={styles.row}
                onPress={() => props.onSelectTrack(track.key)}
              >
                <Text style={[styles.text, track.selected && styles.selected]}>
                  {track.label}
                </Text>
                {track.selected && (
                  <Ionicons name="checkmark" size={20} color={colors.primary} />
                )}
              </Pressable>
            ))}
          </>
        )}

        <Pressable style={styles.button} onPress={props.onPick}>
          <Text style={styles.text}>Choose .srt file</Text>
        </Pressable>

        {props.loaded && (
          <>
            <View style={styles.row}>
              <Pressable style={styles.button} onPress={() => props.onShift(-0.5)}>
                <Text style={styles.text}>Earlier 0.5s</Text>
              </Pressable>
              <Text style={styles.text}>
                {props.offset > 0 ? '+' : ''}
                {props.offset.toFixed(1)}s
              </Text>
              <Pressable style={styles.button} onPress={() => props.onShift(0.5)}>
                <Text style={styles.text}>Later 0.5s</Text>
              </Pressable>
            </View>
            <Pressable onPress={props.onRemove}>
              <Text style={styles.remove}>Remove subtitle</Text>
            </Pressable>
          </>
        )}

        {props.error && <Text style={styles.remove}>{props.error}</Text>}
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
    gap: 12,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.card,
  },
  content: { gap: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { color: '#fff', fontSize: 16, fontWeight: '600' },
  heading: { color: '#aaa', fontSize: 12 },
  button: {
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  text: { color: '#fff', fontSize: 13 },
  selected: { color: colors.primary, fontWeight: '600' },
  remove: { color: '#FF7B7B', fontSize: 13, textAlign: 'center' },
});