import { colors } from '../../theme/colors';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../Text';
import { Ionicons } from '@expo/vector-icons';
import type { WatchRole } from '../../hooks/useWatchSync';

type Props = {
  role: WatchRole;
  qr: string | null;
  peers: number;
  status: string | null;
  busy: boolean;
  onHost: () => void;
  onJoin: () => void;
  onStop: () => void;
  onClose: () => void;
};

export default function WatchPanel(props: Props) {
  return (
    <View style={styles.panel}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.row}>
          <Text style={styles.title}>Watch together</Text>
          <Pressable onPress={props.onClose} hitSlop={12}>
            <Ionicons name="close" size={22} color="#fff" />
          </Pressable>
        </View>

        {props.role === 'none' && (
          <>
            <Pressable
              style={styles.button}
              onPress={props.onHost}
              disabled={props.busy}
            >
              <Text style={styles.text}>Host (show QR code)</Text>
            </Pressable>
            <Pressable
              style={styles.button}
              onPress={props.onJoin}
              disabled={props.busy}
            >
              <Text style={styles.text}>Join (scan QR code)</Text>
            </Pressable>
          </>
        )}

        {props.role === 'host' && props.qr && (
          <>
            <Image source={{ uri: props.qr }} style={styles.qr} />
            <Text style={styles.text}>Phones connected: {props.peers}</Text>
          </>
        )}

        {props.role === 'guest' && (
          <Text style={styles.text}>Connected. The host controls playback</Text>
        )}

        {props.role !== 'none' && (
          <Pressable style={styles.button} onPress={props.onStop}>
            <Text style={styles.text}>Stop</Text>
          </Pressable>
        )}

        {props.status && <Text style={styles.warning}>{props.status}</Text>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    top: '6%',
    alignSelf: 'center',
    width: 300,
    maxHeight: '88%',
    borderRadius: 16,
    backgroundColor: colors.card,
  },
  content: { gap: 12, padding: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { color: '#fff', fontSize: 16, fontWeight: '600' },
  button: {
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  qr: { alignSelf: 'center', width: 200, height: 200, borderRadius: 8 },
  text: { color: '#fff', fontSize: 13, textAlign: 'center' },
  warning: { color: '#FF7B7B', fontSize: 13, textAlign: 'center' },
});