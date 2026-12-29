import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from './Text';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { colors } from '../theme/colors';
import { createPlaylist, getPlaylists, type MediaKind } from '../utils/libraryStore';

type Props = {
  kind: MediaKind;
  onOpen: (playlistId: string, title: string) => void;
};

export default function PlaylistList({ kind, onOpen }: Props) {
  useIsFocused(); // wapas aane par list dobara padho
  const [name, setName] = useState('');

  const create = () => {
    const title = name.trim();
    if (!title) return;
    const id = createPlaylist(kind, title);
    setName('');
    onOpen(id, title);
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Pressable style={styles.row} onPress={() => onOpen('favorites', 'Favorites')}>
        <Ionicons name="heart" size={28} color={colors.primary} />
        <Text style={styles.name}>Favorites</Text>
      </Pressable>

      {getPlaylists(kind).map((playlist) => (
        <Pressable
          key={playlist.id}
          style={styles.row}
          onPress={() => onOpen(playlist.id, playlist.name)}
        >
          <Ionicons name="list" size={28} color={colors.primary} />
          <Text style={styles.name} numberOfLines={1}>
            {playlist.name}
          </Text>
          <Text style={styles.meta}>{playlist.items.length}</Text>
        </Pressable>
      ))}

      <View style={styles.form}>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="New playlist name"
          placeholderTextColor={colors.muted}
          onSubmitEditing={create}
        />
        <Pressable onPress={create} hitSlop={12}>
          <Ionicons name="add-circle" size={32} color={colors.primary} />
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.card,
  },
  name: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
  meta: { color: colors.muted, fontSize: 13 },
  form: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  input: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    color: colors.text,
    backgroundColor: colors.card,
  },
});