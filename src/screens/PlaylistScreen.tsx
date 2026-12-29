import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useIsFocused } from '@react-navigation/native';
import AudioRow from '../components/AudioRow';
import MediaMenu, { type MediaTarget } from '../components/MediaMenu';
import VideoCollection from '../components/VideoCollection';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useVideoLibrary } from '../context/VideoLibraryContext';
import { useAudioLibrary } from '../hooks/useAudioLibrary';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';
import { deletePlaylist, getItems } from '../utils/libraryStore';

type Props = NativeStackScreenProps<RootStackParamList, 'Playlist'>;

function pick<T extends { id: string }>(ids: string[], all: T[]): T[] {
  const byId = new Map(all.map((item) => [item.id, item]));
  return ids.map((id) => byId.get(id)).filter((item): item is T => !!item);
}

function Actions(props: { onPlay: () => void; onDelete?: () => void }) {
  return (
    <View style={styles.actions}>
      <Pressable style={[styles.button, styles.primary]} onPress={props.onPlay}>
        <Text style={[styles.text, styles.onPrimary]}>Play all</Text>
      </Pressable>
      {props.onDelete && (
        <Pressable style={styles.button} onPress={props.onDelete}>
          <Text style={styles.text}>Delete playlist</Text>
        </Pressable>
      )}
    </View>
  );
}

export default function PlaylistScreen({ route, navigation }: Props) {
  const { kind, playlistId } = route.params;
  useIsFocused();
  const [, setVersion] = useState(0);
  const refresh = () => setVersion((n) => n + 1);
  const { videos } = useVideoLibrary();
  const audio = useAudioLibrary();
  const { track, playList } = useAudioPlayer();
  const [target, setTarget] = useState<MediaTarget | null>(null);

  const confirmDelete = () =>
    Alert.alert('Delete playlist?', 'Your files will not be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deletePlaylist(playlistId);
          navigation.goBack();
        },
      },
    ]);

  const onDelete = playlistId === 'favorites' ? undefined : confirmDelete;
  const emptyText = 'This playlist is empty. Tap ⋮ on a file to add it here.';

  if (kind === 'video') {
    const list = pick(getItems(playlistId), videos);
    const queue = list.map((v) => v.id);
    const play = (videoId: string) => navigation.navigate('Player', { videoId, queue });

    return (
      <View style={styles.screen}>
        <VideoCollection
          videos={list}
          keepOrder
          playlistId={playlistId}
          onChanged={refresh}
          onPress={(video) => play(video.id)}
          emptyText={emptyText}
          header={
            <Actions onPlay={() => queue[0] && play(queue[0])} onDelete={onDelete} />
          }
        />
      </View>
    );
  }

  if (audio.loading) {
    return (
      <View style={styles.screen}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const list = pick(getItems(playlistId), audio.tracks);

  return (
    <View style={styles.screen}>
      <FlatList
        data={list}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <Actions onPlay={() => list.length && playList(list, 0)} onDelete={onDelete} />
        }
        ListEmptyComponent={<Text style={styles.empty}>{emptyText}</Text>}
        renderItem={({ item, index }) => (
          <AudioRow
            item={item}
            active={track?.id === item.id}
            onPress={() => playList(list, index)}
            onMenu={() => setTarget({ ...item, kind: 'audio', name: item.title })}
          />
        )}
      />
      <MediaMenu
        target={target}
        playlistId={playlistId}
        onClose={() => setTarget(null)}
        onChanged={refresh}
        onDeleted={audio.reload}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  actions: { flexDirection: 'row', gap: 10, padding: 16 },
  button: {
    paddingHorizontal: 16,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: colors.card,
  },
  primary: { backgroundColor: colors.primary },
  text: { color: colors.text, fontSize: 13, fontWeight: '600' },
  onPrimary: { color: colors.onPrimary },
  empty: { color: colors.muted, textAlign: 'center', padding: 24 },
});