import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import FolderRow from '../components/FolderRow';
import PermissionView from '../components/PermissionView';
import SearchBar from '../components/SearchBar';
import VideoRow from '../components/VideoRow';
import { useVideoLibrary } from '../context/VideoLibraryContext';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';

type Props = NativeStackScreenProps<RootStackParamList, 'VideoFolders'>;

export default function VideoFoldersScreen({ navigation }: Props) {
  const {
    permission,
    videos,
    folders,
    loading,
    error,
    requestAccess,
    chooseMore,
    reload,
  } = useVideoLibrary();
  const [query, setQuery] = useState('');

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <PermissionView
        canAskAgain={permission.canAskAgain}
        onRequest={requestAccess}
      />
    );
  }

  const search = query.trim().toLowerCase();
  const results = search
    ? videos.filter((v) => v.filename.toLowerCase().includes(search))
    : [];
  const emptyText = loading ? 'Load ho raha hai...' : 'Koi video nahi mili';

  return (
    <View style={styles.screen}>
      <SearchBar value={query} onChange={setQuery} />

      {permission.accessPrivileges === 'limited' && (
        <Pressable style={styles.banner} onPress={chooseMore}>
          <Text style={styles.bannerText}>
            Sirf kuch videos ka access hai. Aur chunne ke liye dabao.
          </Text>
        </Pressable>
      )}

      {error && <Text style={styles.error}>{error}</Text>}

      {search ? (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <VideoRow
              video={item}
              onPress={() =>
                navigation.navigate('Player', { videoId: item.id })
              }
            />
          )}
          ListEmptyComponent={<Text style={styles.empty}>{emptyText}</Text>}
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
                navigation.navigate('VideoList', {
                  folderId: item.id,
                  title: item.name,
                })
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
  center: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  banner: {
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 12,
    borderRadius: 10,
    backgroundColor: colors.card,
  },
  bannerText: { color: colors.primary, fontSize: 13 },
  error: { color: '#FF7B7B', paddingHorizontal: 16, paddingBottom: 8 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 48 },
});