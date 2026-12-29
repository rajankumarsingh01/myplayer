import { useEffect, useRef, useState } from 'react';
import { Image, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text';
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
        'Connecting. Tap Connect on the popup, then accept on the receiver',
      );
    }
    if (event.phase === 'send') setMessage(null);
  });

  useEventListener(Transfer, 'onReceived', (result) => {
    reset();
    setMessage(
      `Received: ${result.received}, already there: ${result.skipped}, ` +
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
        setMessage('Direct mode needs permission');
        return;
      }
      if (attempt !== attemptRef.current) return;
      const started = await Transfer.startReceiving(direct);
      if (attempt === attemptRef.current) setSession(started);
    } catch (e) {
      if (attempt === attemptRef.current) {
        setMessage(e instanceof Error ? e.message : 'Could not start receiving');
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
      setMessage('Choose files first');
      return;
    }
    setMessage(null);
    try {
      const text = await Transfer.scanQr();
      if (!text) return;

      const pairing = parsePairing(text);
      if (!pairing) {
        setMessage('This is not a MyPlayer QR code');
        return;
      }

      reset();
      setSending(true);
      const result = await Transfer.send(
        files.map((f) => f.uri),
        pairing,
      );
      setMessage(
        `Sent: ${result.sent}, already there: ${result.skipped}, ` +
          `fail: ${result.failed}`,
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not send');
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
      {(
        [
          ['send', 'Send to a phone', 'Choose files, then scan the QR code'],
          ['receive', 'Receive from a phone', 'Show your QR code to the sender'],
          ['laptop', 'Connect to a laptop', 'Use any browser. No software needed'],
        ] as const
      ).map(([item, title, hint]) => (
        <Pressable
          key={item}
          disabled={sending}
          style={[styles.choice, mode === item && styles.choiceOn]}
          onPress={() => {
            if (item === 'laptop') {
              navigation.navigate('Laptop');
              return;
            }
            stopReceiving();
            setMessage(null);
            setMode(item);
          }}>
          <Text style={[styles.title, mode === item && styles.onPrimary]}>{title}</Text>
          <Text style={[styles.hint, mode === item && styles.onPrimary]}>{hint}</Text>
        </Pressable>
      ))}

      {mode === 'receive' &&
        (session ? (
          <View style={styles.card}>
            <Image source={{ uri: session.qr }} style={styles.qr} />
            <Text style={styles.muted}>
              Ask the sender to scan this QR code. IP: {session.ip}
            </Text>
            <Pressable style={styles.button} onPress={stopReceiving}>
              <Text style={[styles.text, styles.onPrimary]}>Stop</Text>
            </Pressable>
          </View>
        ) : starting ? (
          <View style={styles.card}>
            <Text style={styles.muted}>Getting ready...</Text>
            <Pressable style={styles.outline} onPress={stopReceiving}>
              <Text style={styles.text}>Stop</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.card}>
            <Pressable
              style={styles.button}
              onPress={() => startReceiving(false)}
            >
              <Text style={[styles.text, styles.onPrimary]}>On the same Wi-Fi</Text>
            </Pressable>
            <Pressable
              style={styles.outline}
              onPress={() => startReceiving(true)}
            >
              <Text style={styles.text}>Without a router (Direct)</Text>
            </Pressable>
          </View>
        ))}

      {request && (
        <View style={styles.card}>
          <Text style={styles.text}>
            {request.from} {request.count} file(s) waiting to be sent to you
          </Text>
          {request.names.map((name, i) => (
            <Text key={i} style={styles.muted} numberOfLines={1}>
              {name}
            </Text>
          ))}
          {request.count > request.names.length && (
            <Text style={styles.muted}>
              and {request.count - request.names.length} more files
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
                ? 'Choose files'
                : files.length === 1
                  ? files[0].name
                  : `${files.length} files selected`}
            </Text>
          </Pressable>
          <Pressable
            style={styles.button}
            onPress={sending ? () => Transfer.cancelSend() : scanAndSend}
          >
            <Text style={[styles.text, styles.onPrimary]}>
              {sending ? 'Stop' : 'Scan QR and send'}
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
      <Text style={styles.muted}>
        Both devices must be on the same Wi-Fi or hotspot. Use a network you trust.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { gap: 16, padding: 16 },
  choice: { padding: 22, gap: 4, borderRadius: 22, backgroundColor: colors.card },
  choiceOn: { backgroundColor: colors.primary },
  title: { color: colors.text, fontSize: 20, fontWeight: '700' },
  hint: { color: colors.text, fontSize: 14 },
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
    borderRadius: 24,
    backgroundColor: colors.primary,
  },
  outline: {
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 24,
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