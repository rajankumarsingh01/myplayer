import { colors } from '../../theme/colors';
import { useRef, useState } from 'react';
import { FlatList, Pressable, Share, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../Text';
import { Ionicons } from '@expo/vector-icons';
import { formatDuration } from '../../utils/format';
import type { Mark } from '../../utils/studyStore';

type Props = {
  title: string;
  position: number;
  playing: boolean;
  marks: Mark[];
  a: number | null;
  b: number | null;
  onAdd: (time: number, note: string) => void;
  onRemove: (id: string) => void;
  onSeek: (time: number) => void;
  onSetA: () => void;
  onSetB: () => void;
  onClearLoop: () => void;
  onPause: () => void;
  onPlay: () => void;
  onClose: () => void;
};

export default function StudyPanel(props: Props) {
  const [note, setNote] = useState('');
  const noteTime = useRef<number | null>(null);
  const resume = useRef(false);

  // Note likhte waqt video ruk jaati hai aur wahi time yaad rehta hai
  const startTyping = () => {
    if (noteTime.current !== null) return;
    noteTime.current = props.position;
    resume.current = props.playing;
    props.onPause();
  };

  const saveNote = () => {
    if (!note.trim()) return;
    props.onAdd(noteTime.current ?? props.position, note);
    setNote('');
    noteTime.current = null;
    if (resume.current) props.onPlay();
    resume.current = false;
  };

  const share = async () => {
    const lines = props.marks.map(
      (m) => `${formatDuration(m.time)}  ${m.note || 'Bookmark'}`,
    );
    try {
      await Share.share({ message: `${props.title}\n\n${lines.join('\n')}` });
    } catch {
      // share sheet nahi khuli to kuch nahi karna
    }
  };

  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <Text style={styles.heading}>Study mode</Text>
        <Pressable onPress={props.onClose} hitSlop={12}>
          <Ionicons name="close" size={22} color="#fff" />
        </Pressable>
      </View>

      <View style={styles.row}>
        <TextInput
          style={styles.input}
          value={note}
          onChangeText={setNote}
          onFocus={startTyping}
          onSubmitEditing={saveNote}
          placeholder="Write a note at this time"
          placeholderTextColor="#8B94A7"
          returnKeyType="done"
        />
        <Pressable style={styles.button} onPress={saveNote}>
          <Text style={styles.text}>Save</Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        <Pressable
          style={styles.button}
          onPress={() => props.onAdd(props.position, '')}
        >
          <Text style={styles.text}>Bookmark</Text>
        </Pressable>
        <Pressable style={styles.button} onPress={props.onSetA}>
          <Text style={styles.text}>
            A {props.a === null ? '' : formatDuration(props.a)}
          </Text>
        </Pressable>
        <Pressable style={styles.button} onPress={props.onSetB}>
          <Text style={styles.text}>
            B {props.b === null ? '' : formatDuration(props.b)}
          </Text>
        </Pressable>
        {props.a !== null && (
          <Pressable onPress={props.onClearLoop} hitSlop={12}>
            <Ionicons name="close-circle" size={22} color="#FF7B7B" />
          </Pressable>
        )}
      </View>

      <FlatList
        data={props.marks}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={styles.muted}>No notes yet</Text>}
        renderItem={({ item }) => (
          <Pressable style={styles.mark} onPress={() => props.onSeek(item.time)}>
            <Text style={styles.time}>{formatDuration(item.time)}</Text>
            <Text style={styles.note}>{item.note || 'Bookmark'}</Text>
            <Pressable onPress={() => props.onRemove(item.id)} hitSlop={12}>
              <Ionicons name="trash-outline" size={18} color="#8B94A7" />
            </Pressable>
          </Pressable>
        )}
      />

      {props.marks.length > 0 && (
        <Pressable style={styles.button} onPress={share}>
          <Text style={styles.text}>Share notes</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 320,
    maxWidth: '85%',
    gap: 10,
    padding: 16,
    backgroundColor: colors.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heading: { color: '#fff', fontSize: 16, fontWeight: '600' },
  input: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    color: '#fff',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  button: {
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  text: { color: '#fff', fontSize: 13 },
  muted: { color: colors.muted, fontSize: 13, textAlign: 'center' },
  mark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  time: { color: '#6C8CFF', fontSize: 13 },
  note: { flex: 1, color: '#fff', fontSize: 13 },
});