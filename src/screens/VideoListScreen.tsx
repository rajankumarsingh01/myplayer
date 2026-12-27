import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import SearchBar from '../components/SearchBar';
import VideoRow from '../components/VideoRow';
import { useVideoLibrary } from '../context/VideoLibraryContext';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';

type Props = NativeStackScreenProps<RootStackParamList, 'VideoList'>;

export default function VideoListScreen({ route, navigation }: Props) {
  const { videos, loading, reload } = useVideoLibrary();
  const [query, setQuery] = useState('');
  const { folderId } = route.params;

  const list = useMemo(() => {
    const search = query.trim().toLowerCase();
    return videos.filter(
      (v) =>
        v.folderId === folderId && v.filename.toLowerCase().includes(search),
    );
  }, [videos, folderId, query]);

  return (
    <View style={styles.screen}>
      <SearchBar value={query} onChange={setQuery} />
      <FlatList
        data={list}
        keyExtractor={(item) => item.id}
        refreshing={loading}
        onRefresh={reload}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <VideoRow
            video={item}
            onPress={() => navigation.navigate('Player', { videoId: item.id })}
          />
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>Koi video nahi mili</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 48 },
});