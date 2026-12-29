import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';
import type { VideoPlayer } from 'expo-video';
import { colors } from '../theme/colors';
import {
  applySound,
  BANDS,
  PRESETS,
  setBoost,
  setGain,
  setPreset,
  useSound,
} from '../utils/soundStore';

type Props = {
  player: VideoPlayer;
  onClose: () => void;
};

export default function SoundPanel({ player, onClose }: Props) {
  const sound = useSound(player);

  // video ruki ho tab bhi setting lag jaaye
  useEffect(() => {
    applySound(player);
  }, [player, sound.boost, sound.gains]);

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <Text style={styles.title}>Sound</Text>
        <Pressable onPress={onClose} hitSlop={12}>
          <Ionicons name="close" size={22} color="#fff" />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.text}>Volume boost: {100 + sound.boost}%</Text>
        <Slider
          minimumValue={0}
          maximumValue={100}
          step={5}
          value={sound.boost}
          onValueChange={setBoost}
          minimumTrackTintColor={colors.primary}
          maximumTrackTintColor="#777"
          thumbTintColor={colors.primary}
        />
        <Text style={styles.note}>
          High boost can distort sound. Increase slowly with earphones.
        </Text>

        <View style={styles.chips}>
          {Object.keys(PRESETS).map((name) => (
            <Pressable
              key={name}
              style={[styles.chip, sound.preset === name && styles.chipOn]}
              onPress={() => setPreset(name)}
            >
              <Text style={[styles.text, sound.preset === name && styles.onPrimary]}>{name}</Text>
            </Pressable>
          ))}
        </View>

        {BANDS.map((label, band) => (
          <View key={label} style={styles.band}>
            <Text style={styles.label}>{label}</Text>
            <Slider
              style={styles.slider}
              minimumValue={-10}
              maximumValue={10}
              step={1}
              value={sound.gains[band]}
              onSlidingComplete={(value) => setGain(band, value)}
              minimumTrackTintColor={colors.primary}
              maximumTrackTintColor="#777"
              thumbTintColor={colors.primary}
            />
            <Text style={styles.value}>{sound.gains[band]}</Text>
          </View>
        ))}

        {sound.failed && (
          <Text style={styles.warning}>Effect not applied yet. Play a video or song and try again.</Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    flexShrink: 1,
    gap: 10,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.card,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#fff', fontSize: 16, fontWeight: '600' },
  content: { gap: 10 },
  text: { color: '#fff', fontSize: 13 },
  note: { color: '#aaa', fontSize: 11 },
  onPrimary: { color: colors.onPrimary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  chipOn: { backgroundColor: colors.primary },
  band: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { width: 60, color: '#fff', fontSize: 12 },
  slider: { flex: 1, height: 34 },
  value: { width: 28, color: '#fff', fontSize: 12, textAlign: 'right' },
  warning: { color: '#FF7B7B', fontSize: 12 },
});