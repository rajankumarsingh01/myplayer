import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text';
import { useEventListener } from 'expo';
import { useKeepAwake } from 'expo-keep-awake';
import * as DocumentPicker from 'expo-document-picker';
import Web, { type WebSession } from '../../modules/transfer/web';
import { colors } from '../theme/colors';

const mb = (bytes: number) => (bytes / 1048576).toFixed(1);

export default function LaptopScreen() {
  useKeepAwake();
  const [session, setSession] = useState<WebSession | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ name: string; done: number; total: number } | null>(
    null,
  );
  const [files, setFiles] = useState<{ name: string; ok: boolean; sent?: boolean }[]>([]);
  const [sharedCount, setSharedCount] = useState(0);

  const pickFiles = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      multiple: true,
      copyToCacheDirectory: false,
    });
    if (!result.canceled) setSharedCount(Web.share(result.assets.map((a) => a.uri)));
  };

  const start = useCallback(async () => {
    setMessage(null);
    setSharedCount(0);
    try {
      const result = await Web.start();
      if (result.error) setMessage(result.error);
      else setSession(result);
    } catch {
      setMessage('Could not start');
    }
  }, []);

  const stop = () => {
    Web.stop();
    setSession(null);
    setAsking(null);
    setProgress(null);
  };

  useEffect(() => {
    start();
    return () => {
      Web.stop();
    };
  }, [start]);

  useEventListener(Web, 'onApprove', ({ ip }) => setAsking(ip));
  useEventListener(Web, 'onProgress', setProgress);
  useEventListener(Web, 'onFile', (file) => {
    setProgress(null);
    setFiles((list) => [file, ...list]);
  });
  useEventListener(Web, 'onStopped', (event) => {
    setSession(null);
    setAsking(null);
    setProgress(null);
    setMessage(event.message);
  });

  const answer = (allow: boolean) => {
    Web.respond(allow);
    setAsking(null);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {session ? (
        <View style={styles.card}>
          <Text style={styles.muted}>Type this full address, with https://, in the laptop browser</Text>
          {session.urls.map((url) => (
            <Text key={url} style={styles.url} selectable>
              {url}
            </Text>
          ))}
          <Text style={styles.muted}>
            The browser will warn once. Choose Advanced, then Proceed. To verify, the certificate
            SHA-256 fingerprint there must match:
          </Text>
          <Text style={styles.muted} selectable>{session.fingerprint}</Text>
          <Text style={styles.muted}>PIN</Text>
          <Text style={styles.pin}>{session.pin}</Text>
          <Pressable style={[styles.button, styles.primary]} onPress={pickFiles}>
            <Text style={[styles.text, styles.onPrimary]}>Send files to laptop</Text>
          </Pressable>
          {sharedCount > 0 && (
            <Text style={styles.muted}>
              Files on the laptop page: {sharedCount}. Download them there.
            </Text>
          )}
          <Pressable style={styles.button} onPress={stop}>
            <Text style={styles.text}>Stop</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable style={[styles.button, styles.primary]} onPress={start}>
          <Text style={[styles.text, styles.onPrimary]}>Start</Text>
        </Pressable>
      )}

      {asking && (
        <View style={styles.card}>
          <Text style={styles.text}>{asking} wants to connect</Text>
          <View style={styles.row}>
            <Pressable style={[styles.button, styles.primary]} onPress={() => answer(true)}>
              <Text style={[styles.text, styles.onPrimary]}>Allow</Text>
            </Pressable>
            <Pressable style={styles.button} onPress={() => answer(false)}>
              <Text style={styles.text}>Reject</Text>
            </Pressable>
          </View>
        </View>
      )}

      {progress && (
        <View style={styles.card}>
          <Text style={styles.text} numberOfLines={1}>
            {progress.name}
          </Text>
          <Text style={styles.muted}>
            {mb(progress.done)} / {mb(progress.total)} MB
          </Text>
        </View>
      )}

      {message && <Text style={styles.warning}>{message}</Text>}

      {files.map((file, index) => (
        <Text key={`${file.name}-${index}`} style={file.ok ? styles.text : styles.warning}>
          {file.sent
            ? file.ok
              ? 'Sent'
              : 'Not sent'
            : file.ok
              ? 'Received'
              : 'Not received'}
          : {file.name}
        </Text>
      ))}

      <Text style={styles.muted}>
        Use the same Wi-Fi, or connect the laptop to the phone hotspot. Turn off VPN. Keep this
        screen open. Files are saved in Download/MyPlayer.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12 },
  card: {
    alignItems: 'center',
    gap: 10,
    padding: 20,
    borderRadius: 16,
    backgroundColor: colors.card,
  },
  row: { flexDirection: 'row', gap: 12 },
  url: { color: colors.primary, fontSize: 22, fontWeight: '700' },
  pin: { color: colors.text, fontSize: 40, fontWeight: '800', letterSpacing: 8 },
  button: {
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: colors.border,
  },
  primary: { backgroundColor: colors.primary },
  text: { color: colors.text, fontSize: 14 },
  onPrimary: { color: colors.onPrimary },
  muted: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  warning: { color: '#FF7B7B', fontSize: 13, textAlign: 'center' },
});