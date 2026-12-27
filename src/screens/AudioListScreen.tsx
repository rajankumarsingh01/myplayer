import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useAudioLibrary } from '../hooks/useAudioLibrary';
import { colors } from '../theme/colors';
import type { AudioTrack } from '../types/audio';
import { formatDuration } from '../utils/format';
import { getPlaylist, savePlaylist } from '../utils/playlistStore';

function shuffle(list: AudioTrack[]) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function AudioListScreen() {
  const { granted, tracks, loading, error, requestAccess } = useAudioLibrary();
  const { track, playList } = useAudioPlayer();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'playlist'>('all');
  const [playlist, setPlaylist] = useState(getPlaylist);

  const base =
    tab === 'all' ? tracks : tracks.filter((t) => playlist.includes(t.id));
  const shown = base.filter((t) =>
    t.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const togglePlaylist = (id: string) => {
    const nextList = playlist.includes(id)
      ? playlist.filter((x) => x !== id)
      : [...playlist, id];
    setPlaylist(nextList);
    savePlaylist(nextList);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.empty}>
          Gaane dikhane ke liye audio permission chahiye
        </Text>
        <Pressable style={styles.chipOn} onPress={requestAccess}>
          <Text style={styles.chipText}>Permission do</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <TextInput
        style={styles.search}
        value={query}
        onChangeText={setQuery}
        placeholder="Gaana dhoondho"
        placeholderTextColor={colors.muted}
      />

      <View style={styles.tabs}>
        <Pressable
          style={tab === 'all' ? styles.chipOn : styles.chip}
          onPress={() => setTab('all')}
        >
          <Text style={styles.chipText}>Sab gaane</Text>
        </Pressable>
        <Pressable
          style={tab === 'playlist' ? styles.chipOn : styles.chip}
          onPress={() => setTab('playlist')}
        >
          <Text style={styles.chipText}>Meri playlist</Text>
        </Pressable>
        <Pressable
          style={styles.chip}
          onPress={() => shown.length && playList(shuffle(shown), 0)}
        >
          <Ionicons name="shuffle" size={18} color={colors.text} />
        </Pressable>
      </View>

      {error && <Text style={styles.empty}>{error}</Text>}

      <FlatList
        data={shown}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={<Text style={styles.empty}>Koi gaana nahi</Text>}
        renderItem={({ item, index }) => (
          <Pressable style={styles.row} onPress={() => playList(shown, index)}>
            <View style={styles.info}>
              <Text
                style={[
                  styles.title,
                  track?.id === item.id && { color: colors.primary },
                ]}
                numberOfLines={1}
              >
                {item.title}
              </Text>
              <Text style={styles.meta}>{formatDuration(item.duration)}</Text>
            </View>
            <Pressable onPress={() => togglePlaylist(item.id)} hitSlop={12}>
              <Ionicons
                name={playlist.includes(item.id) ? 'heart' : 'heart-outline'}
                size={22}
                color={colors.primary}
              />
            </Pressable>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 24,
    backgroundColor: colors.background,
  },
  search: {
    margin: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    color: colors.text,
    backgroundColor: colors.card,
  },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.card,
  },
  chipOn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.primary,
  },
  chipText: { color: colors.text, fontSize: 13 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  info: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: 15 },
  meta: { color: colors.muted, fontSize: 12 },
  empty: { color: colors.muted, textAlign: 'center', padding: 16 },
});