import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import FolderRow from '../components/FolderRow';
import PermissionView from '../components/PermissionView';
import PlaylistList from '../components/PlaylistList';
import SearchBar from '../components/SearchBar';
import VideoCollection from '../components/VideoCollection';
import { Thumbnail } from '../components/VideoRow';
import { useVideoLibrary } from '../context/VideoLibraryContext';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';
import type { VideoItem } from '../types/media';
import { getHistory } from '../utils/historyStore';
import { getPosition } from '../utils/playbackStore';

const TABS = [
  { key: 'videos', label: 'Videos' },
  { key: 'folders', label: 'Folders' },
  { key: 'playlists', label: 'Playlists' },
  { key: 'history', label: 'History' },
] as const;

export default function VideosScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { permission, videos, folders, loading, error, requestAccess, chooseMore, reload } =
    useVideoLibrary();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('videos');
  useIsFocused(); // wapas aane par history dobara padho

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <PermissionView canAskAgain={permission.canAskAgain} onRequest={requestAccess} />
    );
  }

  const play = (video: VideoItem) => navigation.navigate('Player', { videoId: video.id });
  const byId = new Map(videos.map((v) => [v.id, v]));
  const history = getHistory()
    .map((id) => byId.get(id))
    .filter((v): v is VideoItem => !!v);
  const continueList = history.filter((v) => getPosition(v.id) > 0).slice(0, 10);
  const search = query.trim().toLowerCase();
  const emptyText = loading ? 'Load ho raha hai...' : 'Koi video nahi mili';

  const continueStrip =
    continueList.length > 0 ? (
      <View>
        <Text style={styles.heading}>Continue watching</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.strip}
        >
          {continueList.map((video) => (
            <Pressable key={video.id} style={styles.card} onPress={() => play(video)}>
              <Thumbnail video={video} />
              <Text style={styles.cardName} numberOfLines={1}>
                {video.filename}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    ) : null;

  return (
    <View style={styles.screen}>
      <SearchBar value={query} onChange={setQuery} />

      {!search && (
        <View style={styles.tabs}>
          {TABS.map((item) => (
            <Pressable
              key={item.key}
              style={[styles.chip, tab === item.key && styles.chipOn]}
              onPress={() => setTab(item.key)}
            >
              <Text style={styles.chipText}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {permission.accessPrivileges === 'limited' && (
        <Pressable style={styles.banner} onPress={chooseMore}>
          <Text style={styles.bannerText}>
            Sirf kuch videos ka access hai. Aur chunne ke liye dabao.
          </Text>
        </Pressable>
      )}

      {error && <Text style={styles.error}>{error}</Text>}

      {search ? (
        <VideoCollection
          videos={videos.filter((v) => v.filename.toLowerCase().includes(search))}
          onPress={play}
          emptyText={emptyText}
        />
      ) : tab === 'videos' ? (
        <VideoCollection
          videos={videos}
          onPress={play}
          emptyText={emptyText}
          header={continueStrip}
          refreshing={loading}
          onRefresh={reload}
        />
      ) : tab === 'playlists' ? (
        <PlaylistList
          kind="video"
          onOpen={(playlistId, title) =>
            navigation.navigate('Playlist', { kind: 'video', playlistId, title })
          }
        />
      ) : tab === 'history' ? (
        <VideoCollection
          videos={history}
          onPress={play}
          emptyText="Abhi kuch dekha nahi"
          keepOrder
        />
      ) : (
        <FlatList
          data={folders}
          keyExtractor={(item) => item.id}
          refreshing={loading}
          onRefresh={reload}
          renderItem={({ item }) => (
            <FolderRow
              folder={item}
              onPress={() =>
                navigation.navigate('VideoList', { folderId: item.id, title: item.name })
              }
            />
          )}
          ListEmptyComponent={<Text style={styles.empty}>{emptyText}</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, justifyContent: 'center', backgroundColor: colors.background },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 4 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.card,
  },
  chipOn: { backgroundColor: colors.primary },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  banner: {
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 12,
    borderRadius: 10,
    backgroundColor: colors.card,
  },
  bannerText: { color: colors.primary, fontSize: 13 },
  error: { color: '#FF7B7B', paddingHorizontal: 16, paddingBottom: 8 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 48 },
  heading: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  strip: { gap: 10, paddingHorizontal: 16 },
  card: { width: 150 },
  cardName: { color: colors.text, fontSize: 12, marginTop: 4 },
});