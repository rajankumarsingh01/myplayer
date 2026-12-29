import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import Tools, { type PrivateFile } from '../../modules/transfer/tools';
import PinGate from '../components/PinGate';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';

type Props = NativeStackScreenProps<RootStackParamList, 'Private'>;

export default function PrivateScreen({ navigation }: Props) {
  const [unlocked, setUnlocked] = useState(false);
  const [files, setFiles] = useState<PrivateFile[]>([]);
  const { playList } = useAudioPlayer();

  const load = useCallback(() => {
    Tools.privateList().then(setFiles).catch(() => setFiles([]));
  }, []);

  const [changing, setChanging] = useState(false);

  // Lock again when the app goes to the background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        setUnlocked(false);
        setChanging(false);
      }
    });
    return () => sub.remove();
  }, []);

  const open = (file: PrivateFile) => {
    const id = `ext:${file.name}`;
    if (file.kind === 'video') {
      navigation.navigate('Player', {
        videoId: id,
        external: { uri: file.uri, name: file.name },
      });
      return;
    }
    const title = file.name.replace(/\.[^.]+$/, '');
    playList([{ id, uri: file.uri, title, duration: 0, date: 0 }], 0);
    navigation.navigate('NowPlaying');
  };

  const restore = async (file: PrivateFile) => {
    const ok = await Tools.restore(file.kind, file.name).catch(() => false);
    Alert.alert(ok ? 'Restored to the MyPlayer folder' : 'Could not restore the file');
    load();
  };

  const remove = (file: PrivateFile) =>
    Alert.alert('Delete permanently?', file.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          Tools.removePrivate(file.kind, file.name).then(load);
        },
      },
    ]);

  if (!unlocked) {
    return (
      <PinGate
        onDone={() => {
          setUnlocked(true);
          load();
        }}
      />
    );
  }

  if (changing) {
    return <PinGate change onDone={() => setChanging(false)} />;
  }

  return (
    <FlatList
      style={styles.screen}
      data={files}
      keyExtractor={(item) => `${item.kind}:${item.name}`}
      ListHeaderComponent={
        <View>
          <Text style={styles.warning}>
            No PIN recovery. Uninstalling the app or "Clear data" permanently deletes these files.
            Restore anything you want to keep first.
          </Text>
          <Pressable style={styles.button} onPress={() => setChanging(true)}>
            <Text style={styles.buttonText}>Change PIN</Text>
          </Pressable>
        </View>
      }
      ListEmptyComponent={<Text style={styles.meta}>Nothing here yet</Text>}
      renderItem={({ item }) => (
        <Pressable style={styles.row} onPress={() => open(item)}>
          <Ionicons
            name={item.kind === 'video' ? 'film-outline' : 'musical-notes-outline'}
            size={26}
            color={colors.primary}
          />
          <View style={styles.info}>
            <Text style={styles.name} numberOfLines={2}>
              {item.name}
            </Text>
            <Text style={styles.size}>{(item.size / 1048576).toFixed(1)} MB</Text>
          </View>
          <Pressable onPress={() => restore(item)} hitSlop={10}>
            <Ionicons name="arrow-undo-outline" size={22} color={colors.text} />
          </Pressable>
          <Pressable onPress={() => remove(item)} hitSlop={10}>
            <Ionicons name="trash-outline" size={22} color="#FF7B7B" />
          </Pressable>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  button: {
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 32,
    borderRadius: 24,
    backgroundColor: colors.primary,
  },
  buttonText: { color: colors.onPrimary, fontWeight: '700' },
  warning: { color: '#F5C26B', fontSize: 12, padding: 16 },
  meta: { color: colors.muted, textAlign: 'center', marginTop: 32 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  info: { flex: 1 },
  name: { color: colors.text, fontSize: 14 },
  size: { color: colors.muted, fontSize: 12, marginTop: 2 },
});