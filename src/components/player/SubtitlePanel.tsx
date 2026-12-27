import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

type Props = {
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

      <Pressable style={styles.button} onPress={props.onPick}>
        <Text style={styles.text}>.srt file chuno</Text>
      </Pressable>

      {props.loaded && (
        <>
          <View style={styles.row}>
            <Pressable style={styles.button} onPress={() => props.onShift(-0.5)}>
              <Text style={styles.text}>Jaldi 0.5s</Text>
            </Pressable>
            <Text style={styles.text}>
              {props.offset > 0 ? '+' : ''}
              {props.offset.toFixed(1)}s
            </Text>
            <Pressable style={styles.button} onPress={() => props.onShift(0.5)}>
              <Text style={styles.text}>Der se 0.5s</Text>
            </Pressable>
          </View>
          <Pressable onPress={props.onRemove}>
            <Text style={styles.remove}>Subtitle hatao</Text>
          </Pressable>
        </>
      )}

      {props.error && <Text style={styles.remove}>{props.error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    top: '20%',
    alignSelf: 'center',
    width: 300,
    gap: 12,
    padding: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.9)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { color: '#fff', fontSize: 16, fontWeight: '600' },
  button: {
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  text: { color: '#fff', fontSize: 13 },
  remove: { color: '#FF7B7B', fontSize: 13, textAlign: 'center' },
});