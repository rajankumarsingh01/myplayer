import { useMemo, useState, type ReactElement } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import Storage from 'expo-sqlite/kv-store';
import OptionPanel from './player/OptionPanel';
import MediaMenu, { type MediaTarget } from './MediaMenu';
import { useVideoLibrary } from '../context/VideoLibraryContext';
import VideoRow, { Thumbnail } from './VideoRow';
import { colors } from '../theme/colors';
import type { VideoItem } from '../types/media';

const SORTS = [
  { key: 'new', label: 'Newest first' },
  { key: 'old', label: 'Oldest first' },
  { key: 'name', label: 'Name (A-Z)' },
  { key: 'long', label: 'Longest first' },
];

type Item =
  | { type: 'title'; key: string; title: string }
  | { type: 'row'; key: string; videos: VideoItem[] };

function sortVideos(videos: VideoItem[], sort: string) {
  return [...videos].sort((a, b) => {
    if (sort === 'old') return a.date - b.date;
    if (sort === 'name') return a.filename.localeCompare(b.filename);
    if (sort === 'long') return b.duration - a.duration;
    return b.date - a.date;
  });
}

const monthLabels = new Map<number, string>();

function monthLabel(date: number) {
  if (!date) return 'No date';
  const day = new Date(date);
  const key = day.getFullYear() * 12 + day.getMonth();
  let label = monthLabels.get(key);
  if (!label) {
    label = day.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    monthLabels.set(key, label);
  }
  return label;
}

function buildItems(videos: VideoItem[], columns: number, byMonth: boolean): Item[] {
  const items: Item[] = [];
  let month = '';
  let row: VideoItem[] = [];

  const flush = () => {
    if (row.length === 0) return;
    items.push({ type: 'row', key: row[0].id, videos: row });
    row = [];
  };

  for (const video of videos) {
    if (byMonth) {
      const title = monthLabel(video.date);
      if (title !== month) {
        flush();
        month = title;
        items.push({ type: 'title', key: `title:${title}`, title });
      }
    }
    row.push(video);
    if (row.length === columns) flush();
  }
  flush();
  return items;
}

type Props = {
  videos: VideoItem[];
  onPress: (video: VideoItem) => void;
  emptyText: string;
  header?: ReactElement | null;
  keepOrder?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  playlistId?: string;
  onChanged?: () => void;
};

export default function VideoCollection(props: Props) {
  const { width, height } = useWindowDimensions();
  // player se wapas aane par progress bar update ho
  const focused = useIsFocused();
  const [sort, setSort] = useState(() => Storage.getItemSync('video-sort') ?? 'new');
  const [grid, setGrid] = useState(() => Storage.getItemSync('video-grid') !== 'off');
  const [sortOpen, setSortOpen] = useState(false);
  const [target, setTarget] = useState<MediaTarget | null>(null);
  const { reload } = useVideoLibrary();

  const openMenu = (video: VideoItem) =>
    setTarget({
      kind: 'video',
      id: video.id,
      uri: video.uri,
      name: video.filename,
      duration: video.duration,
      date: video.date,
    });

  const columns = grid ? (width > height ? 4 : 2) : 1;
  const items = useMemo(() => {
    const videos = props.keepOrder ? props.videos : sortVideos(props.videos, sort);
    const byMonth = !props.keepOrder && (sort === 'new' || sort === 'old');
    return buildItems(videos, columns, byMonth);
  }, [props.videos, props.keepOrder, sort, columns]);

  const toggleGrid = () => {
    setGrid(!grid);
    Storage.setItemSync('video-grid', grid ? 'off' : 'on');
  };

  const toolbar = (
    <View style={styles.toolbar}>
      {!props.keepOrder ? (
        <Pressable style={styles.sort} onPress={() => setSortOpen(true)}>
          <Ionicons name="swap-vertical" size={16} color={colors.muted} />
          <Text style={styles.muted}>{SORTS.find((s) => s.key === sort)?.label}</Text>
        </Pressable>
      ) : (
        <View />
      )}
      <Pressable onPress={toggleGrid} hitSlop={12}>
        <Ionicons
          name={grid ? 'list-outline' : 'grid-outline'}
          size={22}
          color={colors.muted}
        />
      </Pressable>
    </View>
  );

  return (
    <>
      <FlatList
        data={items}
        extraData={focused}
        initialNumToRender={6}
        maxToRenderPerBatch={4}
        windowSize={5}
        keyExtractor={(item) => item.key}
        keyboardShouldPersistTaps="handled"
        refreshing={props.refreshing}
        onRefresh={props.onRefresh}
        ListHeaderComponent={
          <>
            {props.header}
            {toolbar}
          </>
        }
        ListEmptyComponent={<Text style={styles.empty}>{props.emptyText}</Text>}
        renderItem={({ item }) => {
          if (item.type === 'title') {
            return <Text style={styles.month}>{item.title}</Text>;
          }
          if (!grid) {
            const video = item.videos[0];
            return (
              <VideoRow
                video={video}
                onPress={() => props.onPress(video)}
                onMenu={() => openMenu(video)}
              />
            );
          }
          return (
            <View style={styles.gridRow}>
              {item.videos.map((video) => (
                <Pressable
                  key={video.id}
                  style={styles.cell}
                  onPress={() => props.onPress(video)}
                  onLongPress={() => openMenu(video)}
                >
                  <Thumbnail video={video} />
                  <View style={styles.nameRow}>
                    <Text style={[styles.name, styles.flexName]} numberOfLines={2}>
                      {video.filename}
                    </Text>
                    <Pressable onPress={() => openMenu(video)} hitSlop={10}>
                      <Ionicons name="ellipsis-vertical" size={16} color={colors.muted} />
                    </Pressable>
                  </View>
                </Pressable>
              ))}
              {Array.from({ length: columns - item.videos.length }, (_, i) => (
                <View key={i} style={styles.cell} />
              ))}
            </View>
          );
        }}
      />

      <MediaMenu
        target={target}
        playlistId={props.playlistId}
        onClose={() => setTarget(null)}
        onChanged={() => props.onChanged?.()}
        onDeleted={() => {
          reload();
          props.onChanged?.();
        }}
      />

      <Modal
        visible={sortOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSortOpen(false)}
      >
        <View style={styles.backdrop}>
          <OptionPanel
            title="Sort by"
            options={SORTS.map((s) => ({ ...s, selected: s.key === sort }))}
            onSelect={(key) => {
              setSort(key);
              Storage.setItemSync('video-sort', key);
              setSortOpen(false);
            }}
            onClose={() => setSortOpen(false)}
          />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  muted: { color: colors.muted, fontSize: 13 },
  month: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  gridRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingBottom: 14 },
  cell: { flex: 1 },
  name: { color: colors.text, fontSize: 13, marginTop: 6 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 48 },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flexName: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
});