import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as LocalAuthentication from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import Tools, { type PrivateFile } from '../../modules/transfer/tools';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';

type Props = NativeStackScreenProps<RootStackParamList, 'Private'>;

export default function PrivateScreen({ navigation }: Props) {
  const [unlocked, setUnlocked] = useState(false);
  const [files, setFiles] = useState<PrivateFile[]>([]);
  const asking = useRef(false);
  const { playList } = useAudioPlayer();

  const load = useCallback(() => {
    Tools.privateList().then(setFiles).catch(() => setFiles([]));
  }, []);

  const unlock = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    try {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) {
        Alert.alert('Pehle phone me screen lock lagao');
        return;
      }
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Private folder kholo',
      });
      if (result.success) {
        setUnlocked(true);
        load();
      }
    } finally {
      asking.current = false;
    }
  }, [load]);

  useEffect(() => {
    unlock();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' && !asking.current) setUnlocked(false);
    });
    return () => sub.remove();
  }, [unlock]);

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
    Alert.alert(ok ? 'Wapas aa gayi (MyPlayer folder me)' : 'Wapas nahi aa paayi');
    load();
  };

  const remove = (file: PrivateFile) =>
    Alert.alert('Hamesha ke liye delete?', file.name, [
      { text: 'Nahi', style: 'cancel' },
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
      <View style={styles.center}>
        <Ionicons name="lock-closed-outline" size={56} color={colors.primary} />
        <Pressable style={styles.button} onPress={unlock}>
          <Text style={styles.buttonText}>Kholo</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.screen}
      data={files}
      keyExtractor={(item) => `${item.kind}:${item.name}`}
      ListHeaderComponent={
        <Text style={styles.warning}>
          App uninstall karne se pehle yahan ki files wapas nikal lo.
        </Text>
      }
      ListEmptyComponent={<Text style={styles.meta}>Abhi kuch nahi hai</Text>}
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    backgroundColor: colors.background,
  },
  button: {
    paddingHorizontal: 32,
    paddingVertical: 12,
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