import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../components/Text';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import AudioRow from '../components/AudioRow';
import MediaMenu, { type MediaTarget } from '../components/MediaMenu';
import PlaylistList from '../components/PlaylistList';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useAudioLibrary } from '../hooks/useAudioLibrary';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';
import type { AudioTrack } from '../types/audio';

function shuffle(list: AudioTrack[]) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function AudioListScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { granted, tracks, loading, error, requestAccess, reload } = useAudioLibrary();
  const { track, playList } = useAudioPlayer();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'playlists'>('all');
  const [target, setTarget] = useState<MediaTarget | null>(null);

  const search = query.trim().toLowerCase();
  const shown = tracks.filter((t) => t.title.toLowerCase().includes(search));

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
        <Text style={styles.empty}>Allow audio access to show your songs</Text>
        <Pressable style={[styles.chip, styles.chipOn]} onPress={requestAccess}>
          <Text style={[styles.chipText, styles.onPrimary]}>Allow access</Text>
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
        placeholder="Search songs"
        placeholderTextColor={colors.muted}
      />

      <View style={styles.tabs}>
        <Pressable
          style={[styles.chip, tab === 'all' && styles.chipOn]}
          onPress={() => setTab('all')}
        >
          <Text style={[styles.chipText, tab === 'all' && styles.onPrimary]}>All songs</Text>
        </Pressable>
        <Pressable
          style={[styles.chip, tab === 'playlists' && styles.chipOn]}
          onPress={() => setTab('playlists')}
        >
          <Text style={[styles.chipText, tab === 'playlists' && styles.onPrimary]}>Playlists</Text>
        </Pressable>
        <Pressable
          style={styles.chip}
          onPress={() => shown.length && playList(shuffle(shown), 0)}
        >
          <Ionicons name="shuffle" size={18} color={colors.text} />
        </Pressable>
      </View>

      {error && <Text style={styles.empty}>{error}</Text>}

      {tab === 'playlists' ? (
        <PlaylistList
          kind="audio"
          onOpen={(playlistId, title) =>
            navigation.navigate('Playlist', { kind: 'audio', playlistId, title })
          }
        />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={styles.empty}>No songs found</Text>}
          renderItem={({ item, index }) => (
            <AudioRow
              item={item}
              active={track?.id === item.id}
              onPress={() => playList(shown, index)}
              onMenu={() => setTarget({ ...item, kind: 'audio', name: item.title })}
            />
          )}
        />
      )}

      <MediaMenu
        target={target}
        onClose={() => setTarget(null)}
        onChanged={() => {}}
        onDeleted={reload}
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
    borderRadius: 24,
    minHeight: 48,
    color: colors.text,
    backgroundColor: colors.card,
  },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  chip: {
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: colors.card,
  },
  chipOn: { backgroundColor: colors.primary },
  chipText: { color: colors.text, fontSize: 13 },
  onPrimary: { color: colors.onPrimary },
  empty: { color: colors.muted, textAlign: 'center', padding: 16 },
});