import { useEffect, useRef, useState } from 'react';
import {
  Image,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useEventListener } from 'expo';
import * as DocumentPicker from 'expo-document-picker';
import { useKeepAwake } from 'expo-keep-awake';
import Transfer, {
  type IncomingRequest,
  type Pairing,
  type Progress,
} from '../../modules/transfer';
import { colors } from '../theme/colors';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';

const mb = (bytes: number) => (bytes / (1024 * 1024)).toFixed(1);

const PHASE = { check: 'Check', send: 'Bhej rahe', receive: 'Aa rahi' };

function parsePairing(text: string): Pairing | null {
  try {
    const data = JSON.parse(text);
    if (
      data.v !== 1 ||
      !/^(\d{1,3}\.){3}\d{1,3}$/.test(data.ip) ||
      !/^[0-9a-f]{32}$/.test(data.token) ||
      !/^[0-9a-f]{64}$/.test(data.fp)
    ) {
      return null;
    }
    const pairing: Pairing = { ip: data.ip, token: data.token, fp: data.fp };
    if (typeof data.ssid === 'string' && typeof data.pass === 'string') {
      pairing.ssid = data.ssid;
      pairing.pass = data.pass;
    }
    return pairing;
  } catch {
    return null;
  }
}

async function askNearbyPermission() {
  const needed =
    Number(Platform.Version) >= 33
      ? [PermissionsAndroid.PERMISSIONS.NEARBY_WIFI_DEVICES]
      : [
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
        ];
  const result = await PermissionsAndroid.requestMultiple(needed);
  return needed.every((p) => result[p] === 'granted');
}

export default function TransferScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  useKeepAwake();

  const [mode, setMode] = useState<'send' | 'receive'>('send');
  const [session, setSession] = useState<{ ip: string; qr: string } | null>(
    null,
  );
  const [starting, setStarting] = useState(false);
  const [request, setRequest] = useState<IncomingRequest | null>(null);
  const [files, setFiles] = useState<{ uri: string; name: string }[]>([]);
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [speed, setSpeed] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const startRef = useRef<{ phase: string; at: number } | null>(null);
  const attemptRef = useRef(0);

  const reset = () => {
    startRef.current = null;
    setProgress(null);
    setSpeed(0);
  };

  useEventListener(Transfer, 'onRequest', (event) => {
    reset();
    setMessage(null);
    setRequest(event);
  });

  useEventListener(Transfer, 'onProgress', (event) => {
    if (startRef.current?.phase !== event.phase) {
      startRef.current = { phase: event.phase, at: Date.now() };
      setSpeed(0);
    }
    const seconds = (Date.now() - startRef.current.at) / 1000;
    if (seconds > 0.5) setSpeed(event.moved / seconds);
    setProgress(event);

    if (event.phase === 'check' && event.done === event.total) {
      setMessage(
        'Connect ho rahe hain. Popup aaye to Connect dabao, phir receiver Accept kare',
      );
    }
    if (event.phase === 'send') setMessage(null);
  });

  useEventListener(Transfer, 'onReceived', (result) => {
    reset();
    setMessage(
      `Mili: ${result.received}, pehle se thi: ${result.skipped}, ` +
        `kharab: ${result.failed} (Download/MyPlayer)`,
    );
  });

  useEventListener(Transfer, 'onReceiveError', (event) => {
    reset();
    setRequest(null);
    setMessage(event.message);
  });

  useEffect(
    () => () => {
      attemptRef.current += 1;
      Transfer.stopReceiving();
      Transfer.cancelSend();
    },
    [],
  );

  const stopReceiving = () => {
    attemptRef.current += 1;
    Transfer.stopReceiving();
    setStarting(false);
    setSession(null);
    setRequest(null);
    reset();
  };

  const startReceiving = async (direct: boolean) => {
    setMessage(null);
    const attempt = ++attemptRef.current;
    setStarting(true);
    try {
      if (direct && !(await askNearbyPermission())) {
        setMessage('Direct mode ke liye permission chahiye');
        return;
      }
      if (attempt !== attemptRef.current) return;
      const started = await Transfer.startReceiving(direct);
      if (attempt === attemptRef.current) setSession(started);
    } catch (e) {
      if (attempt === attemptRef.current) {
        setMessage(e instanceof Error ? e.message : 'Receive shuru nahi hua');
      }
    } finally {
      if (attempt === attemptRef.current) setStarting(false);
    }
  };

  const respond = (accept: boolean) => {
    Transfer.respond(accept);
    setRequest(null);
  };

  const pickFiles = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      multiple: true,
      copyToCacheDirectory: false,
    });
    if (result.canceled) return;
    setFiles(result.assets.map((a) => ({ uri: a.uri, name: a.name })));
    setMessage(null);
  };

  const scanAndSend = async () => {
    if (files.length === 0) {
      setMessage('Pehle files chuno');
      return;
    }
    setMessage(null);
    try {
      const text = await Transfer.scanQr();
      if (!text) return;

      const pairing = parsePairing(text);
      if (!pairing) {
        setMessage('Yeh MyPlayer ka QR nahi hai');
        return;
      }

      reset();
      setSending(true);
      const result = await Transfer.send(
        files.map((f) => f.uri),
        pairing,
      );
      setMessage(
        `Bheji: ${result.sent}, pehle se thi: ${result.skipped}, ` +
          `fail: ${result.failed}`,
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Bhej nahi paaye');
    } finally {
      setSending(false);
      reset();
    }
  };

  const percent =
    progress && progress.total > 0
      ? Math.round((progress.done / progress.total) * 100)
      : 0;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable
        style={styles.button}
        disabled={sending}
        onPress={() => navigation.navigate('Laptop')}
      >
        <Text style={[styles.text, styles.onPrimary]}>Laptop se jodo</Text>
      </Pressable>

      <View style={styles.tabs}>
        {(['send', 'receive'] as const).map((item) => (
          <Pressable
            key={item}
            disabled={sending}
            style={[styles.tab, mode === item && styles.tabOn]}
            onPress={() => {
              stopReceiving();
              setMessage(null);
              setMode(item);
            }}
          >
            <Text style={[styles.text, mode === item && styles.onPrimary]}>
              {item === 'send' ? 'Bhejo' : 'Receive karo'}
            </Text>
          </Pressable>
        ))}
      </View>

      {mode === 'receive' &&
        (session ? (
          <View style={styles.card}>
            <Image source={{ uri: session.qr }} style={styles.qr} />
            <Text style={styles.muted}>
              Sender se yeh QR scan karwao. IP: {session.ip}
            </Text>
            <Pressable style={styles.button} onPress={stopReceiving}>
              <Text style={[styles.text, styles.onPrimary]}>Band karo</Text>
            </Pressable>
          </View>
        ) : starting ? (
          <View style={styles.card}>
            <Text style={styles.muted}>Taiyaar ho raha hai...</Text>
            <Pressable style={styles.outline} onPress={stopReceiving}>
              <Text style={styles.text}>Roko</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.card}>
            <Pressable
              style={styles.button}
              onPress={() => startReceiving(false)}
            >
              <Text style={[styles.text, styles.onPrimary]}>Same Wi-Fi par</Text>
            </Pressable>
            <Pressable
              style={styles.outline}
              onPress={() => startReceiving(true)}
            >
              <Text style={styles.text}>Bina router (Direct)</Text>
            </Pressable>
          </View>
        ))}

      {request && (
        <View style={styles.card}>
          <Text style={styles.text}>
            {request.from} {request.count} file bhejna chahta hai
          </Text>
          {request.names.map((name, i) => (
            <Text key={i} style={styles.muted} numberOfLines={1}>
              {name}
            </Text>
          ))}
          {request.count > request.names.length && (
            <Text style={styles.muted}>
              aur {request.count - request.names.length} files
            </Text>
          )}
          <Text style={styles.text}>{mb(request.size)} MB</Text>
          <Pressable style={styles.button} onPress={() => respond(true)}>
            <Text style={[styles.text, styles.onPrimary]}>Accept</Text>
          </Pressable>
          <Pressable style={styles.outline} onPress={() => respond(false)}>
            <Text style={styles.text}>Reject</Text>
          </Pressable>
        </View>
      )}

      {mode === 'send' && (
        <View style={styles.card}>
          <Pressable
            style={styles.outline}
            onPress={pickFiles}
            disabled={sending}
          >
            <Text style={styles.text} numberOfLines={1}>
              {files.length === 0
                ? 'Files chuno'
                : files.length === 1
                  ? files[0].name
                  : `${files.length} files chuni`}
            </Text>
          </Pressable>
          <Pressable
            style={styles.button}
            onPress={sending ? () => Transfer.cancelSend() : scanAndSend}
          >
            <Text style={[styles.text, styles.onPrimary]}>
              {sending ? 'Roko' : 'QR scan karke bhejo'}
            </Text>
          </Pressable>
        </View>
      )}

      {progress && (
        <View style={styles.card}>
          <Text style={styles.text} numberOfLines={1}>
            {PHASE[progress.phase]} {progress.index + 1}/{progress.count}:{' '}
            {progress.name}
          </Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${percent}%` }]} />
          </View>
          <Text style={styles.muted}>
            {percent}% · {mb(progress.done)}/{mb(progress.total)} MB
            {progress.phase !== 'check' ? ` · ${mb(speed)} MB/s` : ''}
          </Text>
        </View>
      )}

      {message && <Text style={styles.muted}>{message}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { gap: 16, padding: 16 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.card,
  },
  tabOn: { backgroundColor: colors.primary },
  card: {
    gap: 12,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.card,
  },
  qr: { alignSelf: 'center', width: 260, height: 260, borderRadius: 8 },
  onPrimary: { color: colors.onPrimary },
  button: {
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.primary,
  },
  outline: {
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  text: { color: colors.text, fontSize: 14, textAlign: 'center' },
  muted: { color: colors.muted, fontSize: 13, textAlign: 'center' },
  track: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: colors.border,
  },
  fill: { height: 8, backgroundColor: colors.primary },
});