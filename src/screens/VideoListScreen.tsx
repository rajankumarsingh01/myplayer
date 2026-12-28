import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import SearchBar from '../components/SearchBar';
import VideoCollection from '../components/VideoCollection';
import { useVideoLibrary } from '../context/VideoLibraryContext';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';

type Props = NativeStackScreenProps<RootStackParamList, 'VideoList'>;

export default function VideoListScreen({ route, navigation }: Props) {
  const { videos, loading, reload } = useVideoLibrary();
  const [query, setQuery] = useState('');
  const { folderId } = route.params;
  const search = query.trim().toLowerCase();

  return (
    <View style={styles.screen}>
      <SearchBar value={query} onChange={setQuery} />
      <VideoCollection
        videos={videos.filter(
          (v) => v.folderId === folderId && v.filename.toLowerCase().includes(search),
        )}
        onPress={(video) => navigation.navigate('Player', { videoId: video.id })}
        emptyText="Koi video nahi mili"
        refreshing={loading}
        onRefresh={reload}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
});