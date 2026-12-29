import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text';
import SoundPanel from '../components/SoundPanel';
import { useEventListener } from 'expo';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { colors } from '../theme/colors';
import { formatDuration } from '../utils/format';

const SLEEP = [
  { label: 'Off', value: null },
  { label: '15 min', value: 15 },
  { label: '30 min', value: 30 },
  { label: '60 min', value: 60 },
  { label: 'End of song', value: 'end' },
] as const;

export default function NowPlayingScreen() {
  const audio = useAudioPlayer();
  const { player, track } = audio;
  const [position, setPosition] = useState(player.currentTime || 0);
  const [drag, setDrag] = useState<number | null>(null);
  const [soundOpen, setSoundOpen] = useState(false);

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    setPosition(currentTime);
  });

  if (!track) {
    return (
      <View style={styles.screen}>
        <Text style={styles.meta}>Nothing is playing</Text>
      </View>
    );
  }

  const shown = drag ?? position;
  const total = track.duration || player.duration || 0;
  const left = audio.sleepUntil
    ? Math.max(1, Math.ceil((audio.sleepUntil - Date.now()) / 60000))
    : null;

  return (
    <View style={styles.screen}>
      <View style={styles.art}>
        <Ionicons name="musical-notes" size={120} color={colors.primary} />
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {track.title}
      </Text>
      {audio.error && <Text style={styles.meta}>{audio.error}</Text>}

      <View>
        <Slider
          value={shown}
          minimumValue={0}
          maximumValue={total || 1}
          minimumTrackTintColor={colors.primary}
          maximumTrackTintColor={colors.border}
          thumbTintColor={colors.primary}
          onValueChange={(v) => drag !== null && setDrag(v)}
          onSlidingStart={(v) => setDrag(v)}
          onSlidingComplete={(v) => {
            player.currentTime = v;
            setPosition(v);
            setDrag(null);
          }}
        />
        <View style={styles.times}>
          <Text style={styles.meta}>{formatDuration(shown)}</Text>
          <Text style={styles.meta}>{formatDuration(total)}</Text>
        </View>
      </View>

      <View style={styles.controls}>
        <Pressable onPress={audio.cycleRepeat} hitSlop={12}>
          <Ionicons
            name="repeat"
            size={26}
            color={audio.repeat === 'off' ? colors.muted : colors.primary}
          />
          <Text style={styles.small}>{{ off: 'Off', all: 'All', one: 'One' }[audio.repeat]}</Text>
        </Pressable>
        <Pressable onPress={audio.prev} hitSlop={12}>
          <Ionicons name="play-skip-back" size={32} color={colors.text} />
        </Pressable>
        <Pressable style={styles.play} onPress={audio.toggle}>
          <Ionicons
            name={audio.playing ? 'pause' : 'play'}
            size={34}
            color={colors.onPrimary}
          />
        </Pressable>
        <Pressable onPress={audio.next} hitSlop={12}>
          <Ionicons name="play-skip-forward" size={32} color={colors.text} />
        </Pressable>
        <Pressable onPress={() => setSoundOpen(true)} hitSlop={12}>
          <Ionicons name="options-outline" size={26} color={colors.text} />
        </Pressable>
        <Modal
          visible={soundOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setSoundOpen(false)}
        >
          <View style={{ flex: 1, justifyContent: 'flex-end', padding: 12, paddingBottom: 32 }}>
            <SoundPanel player={player} onClose={() => setSoundOpen(false)} />
          </View>
        </Modal>
      </View>

      <Text style={styles.meta}>
        Sleep timer
        {left ? `: ${left} min left` : ''}
        {audio.sleepAtEnd ? ': at end of song' : ''}
      </Text>
      <View style={styles.sleep}>
        {SLEEP.map((option) => (
          <Pressable
            key={option.label}
            style={styles.chip}
            onPress={() => audio.setSleep(option.value)}
          >
            <Text style={styles.chipText}>{option.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'center',
    gap: 20,
    padding: 24,
    backgroundColor: colors.background,
  },
  art: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 300,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 32,
    backgroundColor: colors.card,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  play: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  spacer: { width: 26 },
  small: { color: colors.muted, fontSize: 10, textAlign: 'center' },
  meta: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  sleep: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.card,
  },
  chipText: { color: colors.text, fontSize: 12 },
});