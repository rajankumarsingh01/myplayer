import { useEffect, useState, type ComponentProps } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as MediaLibrary from 'expo-media-library/legacy';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Slider from '@react-native-community/slider';
import Open from '../../modules/transfer/open';
import Tools from '../../modules/transfer/tools';
import { colors } from '../theme/colors';
import { formatDate, formatDuration, getFolder } from '../utils/format';
import {
  addToPlaylist,
  createPlaylist,
  forgetItem,
  getFavorites,
  getPlaylists,
  removeFromPlaylist,
  toggleFavorite,
  type MediaKind,
} from '../utils/libraryStore';

export type MediaTarget = {
  kind: MediaKind;
  id: string;
  uri: string;
  name: string;
  duration: number;
  date: number;
};

type Props = {
  target: MediaTarget | null;
  playlistId?: string;
  onClose: () => void;
  onChanged: () => void;
  onDeleted: () => void;
};

type RowProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
};

function Row({ icon, label, onPress }: RowProps) {
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <Ionicons name={icon} size={22} color={colors.primary} />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

function Sheet(props: Props & { target: MediaTarget }) {
  const { target, playlistId, onClose, onChanged, onDeleted } = props;
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<'menu' | 'playlists' | 'info' | 'cut'>('menu');
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(target.duration);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [size, setSize] = useState<number | null>(null);
  const favorite = getFavorites().includes(target.id);

  useEffect(() => {
    Open.fileSize(target.id, target.kind)
      .then(setSize)
      .catch(() => setSize(null));
  }, [target]);

  const done = () => {
    onChanged();
    onClose();
  };

  const remove = async () => {
    try {
      const deleted = await MediaLibrary.deleteAssetsAsync([target.id]);
      if (deleted) {
        forgetItem(target.id);
        onDeleted();
      }
    } catch {
      Alert.alert('Delete nahi hui');
    }
    onClose();
  };

  // Android 11+ khud confirm popup dikhata hai
  const confirmRemove = () => {
    if (Number(Platform.Version) >= 30) {
      remove();
      return;
    }
    Alert.alert('Delete karein?', target.name, [
      { text: 'Nahi', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: remove },
    ]);
  };

  const baseName = target.name.replace(/\.[^.]+$/, '');

  const run = async (job: () => Promise<string | null>, success: string) => {
    setBusy(true);
    try {
      const error = await job();
      Alert.alert(error ?? success);
    } catch {
      Alert.alert('Nahi ban paaya');
    }
    onClose();
  };

  const moveToPrivate = async () => {
    setBusy(true);
    const fileName =
      target.kind === 'video' ? target.name : `${target.name}.${target.uri.split('.').pop()}`;
    const copied = await Tools.hide(target.id, target.kind, fileName).catch(() => null);
    if (!copied) {
      Alert.alert('Private folder me copy nahi hui');
      onClose();
      return;
    }

    try {
      await MediaLibrary.deleteAssetsAsync([target.id]);
    } catch {
      // user ne mana kiya, neeche check hota hai
    }

    // original abhi bhi hai to copy hata do, warna copy hi bachi hui file hai
    if (await Tools.exists(target.id, target.kind).catch(() => false)) {
      await Tools.removePrivate(target.kind, copied);
    } else {
      forgetItem(target.id);
      onDeleted();
    }
    onClose();
  };

  const confirmPrivate = () =>
    Alert.alert(
      'Private folder me daalein?',
      'App uninstall ya data clear karne par private files hamesha ke liye delete ho jayengi.',
      [
        { text: 'Nahi', style: 'cancel' },
        { text: 'Daalo', onPress: moveToPrivate },
      ],
    );

  const create = () => {
    const title = name.trim();
    if (!title) return;
    addToPlaylist(createPlaylist(target.kind, title), target.id);
    done();
  };

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <Pressable style={styles.backdrop} onPress={() => !busy && onClose()} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <Text style={styles.title} numberOfLines={2}>
          {target.name}
        </Text>

        {busy && <Text style={styles.info}>Kaam chal raha hai, ruko...</Text>}

        {!busy && view === 'menu' && (
          <>
            <Row
              icon={favorite ? 'heart' : 'heart-outline'}
              label={favorite ? 'Favorites se hatao' : 'Favorites me daalo'}
              onPress={() => {
                toggleFavorite(target.id);
                done();
              }}
            />
            <Row icon="add-circle-outline" label="Playlist me daalo" onPress={() => setView('playlists')} />
            {playlistId && playlistId !== 'favorites' && (
              <Row
                icon="remove-circle-outline"
                label="Is playlist se hatao"
                onPress={() => {
                  removeFromPlaylist(playlistId, target.id);
                  done();
                }}
              />
            )}
            <Row
              icon="share-social-outline"
              label="Share"
              onPress={() => {
                Open.share(target.id, target.kind).catch(() => Alert.alert('Share nahi hua'));
                onClose();
              }}
            />
            <Row icon="information-circle-outline" label="File info" onPress={() => setView('info')} />
            {target.kind === 'video' && (
              <>
                <Row icon="cut-outline" label="Video cut karo" onPress={() => setView('cut')} />
                <Row
                  icon="musical-note-outline"
                  label="Audio nikalo"
                  onPress={() =>
                    run(
                      () => Tools.extractAudio(target.id, baseName),
                      'Audio Music/MyPlayer me save ho gaya',
                    )
                  }
                />
              </>
            )}
            <Row icon="eye-off-outline" label="Private folder me daalo" onPress={confirmPrivate} />
            <Row icon="trash-outline" label="Delete" onPress={confirmRemove} />
          </>
        )}

        {view === 'playlists' && (
          <>
            <ScrollView style={styles.list}>
              {getPlaylists(target.kind).map((playlist) => (
                <Row
                  key={playlist.id}
                  icon={playlist.items.includes(target.id) ? 'checkmark-circle' : 'list'}
                  label={playlist.name}
                  onPress={() => {
                    addToPlaylist(playlist.id, target.id);
                    done();
                  }}
                />
              ))}
            </ScrollView>
            <View style={styles.form}>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="Nayi playlist ka naam"
                placeholderTextColor={colors.muted}
                onSubmitEditing={create}
              />
              <Pressable onPress={create} hitSlop={12}>
                <Ionicons name="checkmark" size={28} color={colors.primary} />
              </Pressable>
            </View>
          </>
        )}

        {!busy && view === 'cut' && (
          <>
            <Text style={styles.info}>Shuru: {formatDuration(start)}</Text>
            <Slider
              minimumValue={0}
              maximumValue={target.duration}
              value={0}
              onSlidingComplete={setStart}
              minimumTrackTintColor={colors.primary}
              thumbTintColor={colors.primary}
            />
            <Text style={styles.info}>Khatam: {formatDuration(end)}</Text>
            <Slider
              minimumValue={0}
              maximumValue={target.duration}
              value={target.duration}
              onSlidingComplete={setEnd}
              minimumTrackTintColor={colors.primary}
              thumbTintColor={colors.primary}
            />
            <Row
              icon="save-outline"
              label="Nayi video save karo"
              onPress={() => {
                if (end - start < 1) {
                  Alert.alert('Khatam ka time shuru se aage rakho');
                  return;
                }
                run(
                  () =>
                    Tools.trim(
                      target.id,
                      `${baseName}_cut_${Date.now()}`,
                      start * 1000,
                      end * 1000,
                    ),
                  'Video Movies/MyPlayer me save ho gayi',
                );
              }}
            />
          </>
        )}

        {view === 'info' && (
          <>
            <Text style={styles.info}>Folder: {getFolder(target.uri).name}</Text>
            <Text style={styles.info}>Duration: {formatDuration(target.duration)}</Text>
            <Text style={styles.info}>Tareekh: {formatDate(target.date)}</Text>
            <Text style={styles.info}>
              Size: {size === null ? 'pata nahi' : `${(size / 1048576).toFixed(1)} MB`}
            </Text>
          </>
        )}
      </View>
    </Modal>
  );
}

export default function MediaMenu(props: Props) {
  if (!props.target) return null;
  return <Sheet key={props.target.id} {...props} target={props.target} />;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    padding: 16,
    gap: 4,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: colors.card,
  },
  title: { color: colors.text, fontSize: 15, fontWeight: '700', marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12 },
  label: { color: colors.text, fontSize: 15 },
  list: { maxHeight: 240 },
  form: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  input: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    color: colors.text,
    backgroundColor: colors.background,
  },
  info: { color: colors.text, fontSize: 14, paddingVertical: 6 },
});