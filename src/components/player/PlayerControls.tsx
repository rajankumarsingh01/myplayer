import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../Text';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { formatDuration } from '../../utils/format';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

type Props = {
  basic?: boolean;
  title: string;
  playing: boolean;
  position: number;
  duration: number;
  speed: number;
  speedOpen: boolean;
  background: boolean;
  zoomed: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  onBack: () => void;
  onAudio: () => void;
  onSubtitles: () => void;
  onMore: () => void;
  onRotate: () => void;
  onPip: () => void;
  onBackground: () => void;
  onResetZoom: () => void;
  onFit: () => void;
  onLock: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSkip: (seconds: number) => void;
  onPlayPause: () => void;
  onSeek: (time: number) => void;
  onScrubbing: (active: boolean) => void;
  onToggleSpeed: () => void;
  onSpeed: (speed: number) => void;
};

type ButtonProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  size?: number;
  disabled?: boolean;
  main?: boolean;
};

function IconButton({ icon, onPress, size = 22, disabled, main }: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={[styles.button, main && styles.main, disabled && styles.disabled]}
    >
      <Ionicons name={icon} size={size} color={main ? colors.onPrimary : '#fff'} />
    </Pressable>
  );
}

export default function PlayerControls(props: Props) {
  const insets = useSafeAreaInsets();
  const [scrub, setScrub] = useState<number | null>(null);
  const shown = scrub ?? props.position;
  const sides = {
    paddingLeft: insets.left + 12,
    paddingRight: insets.right + 12,
  };

  return (
    <View style={[StyleSheet.absoluteFill, styles.root]} pointerEvents="box-none">
      <View pointerEvents="box-none">
        <View style={[styles.bar, sides, { paddingTop: insets.top + 8 }]}>
          <IconButton icon="arrow-back" onPress={props.onBack} />
          <Text style={styles.title} numberOfLines={1}>
            {props.title}
          </Text>
          <IconButton icon="musical-notes-outline" onPress={props.onAudio} />
          <IconButton icon="chatbox-ellipses-outline" onPress={props.onSubtitles} />
          {!props.basic && <IconButton icon="ellipsis-vertical" onPress={props.onMore} />}
        </View>

        <View style={[styles.quick, sides]} pointerEvents="box-none">
          <IconButton icon="phone-landscape-outline" onPress={props.onRotate} />
          {props.basic ? (
            <View style={styles.pill}>
              <Text style={styles.text}>VLC</Text>
            </View>
          ) : (
            <>
              <IconButton icon="albums-outline" onPress={props.onPip} />
              <IconButton
                icon={props.background ? 'headset' : 'headset-outline'}
                onPress={props.onBackground}
              />
            </>
          )}
          <Pressable onPress={props.onToggleSpeed} style={styles.pill}>
            <Text style={styles.text}>{props.speed}x</Text>
          </Pressable>
          {props.zoomed && (
            <Pressable onPress={props.onResetZoom} style={styles.pill}>
              <Text style={styles.text}>Zoom reset</Text>
            </Pressable>
          )}
        </View>
      </View>

      <View style={[styles.bottom, sides, { paddingBottom: insets.bottom + 12 }]}>
        {props.speedOpen && (
          <View style={styles.speeds}>
            {SPEEDS.map((value) => (
              <Pressable
                key={value}
                onPress={() => props.onSpeed(value)}
                style={[styles.pill, value === props.speed && styles.pillActive]}
              >
                <Text style={[styles.text, value === props.speed && styles.onPrimary]}>{value}x</Text>
              </Pressable>
            ))}
          </View>
        )}

        <View style={styles.row}>
          <Text style={styles.text}>{formatDuration(shown)}</Text>
          <Slider
            style={styles.slider}
            minimumValue={0}
            maximumValue={props.duration || 1}
            value={props.position}
            minimumTrackTintColor={colors.primary}
            maximumTrackTintColor="#777"
            thumbTintColor={colors.primary}
            onSlidingStart={() => props.onScrubbing(true)}
            onValueChange={(value) => setScrub(value)}
            onSlidingComplete={(value) => {
              props.onSeek(value);
              setScrub(null);
              props.onScrubbing(false);
            }}
          />
          <Text style={styles.text}>{formatDuration(props.duration)}</Text>
        </View>

        <View style={styles.controls}>
          <IconButton icon="lock-open-outline" onPress={props.onLock} />
          <IconButton
            icon="play-skip-back"
            onPress={props.onPrev}
            disabled={!props.hasPrev}
          />
          <IconButton icon="play-back" onPress={() => props.onSkip(-10)} />
          <IconButton
            icon={props.playing ? 'pause' : 'play'}
            size={34}
            main
            onPress={props.onPlayPause}
          />
          <IconButton icon="play-forward" onPress={() => props.onSkip(10)} />
          <IconButton
            icon="play-skip-forward"
            onPress={props.onNext}
            disabled={!props.hasNext}
          />
          <IconButton icon="scan-outline" onPress={props.onFit} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { justifyContent: 'space-between' },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  title: { flex: 1, color: '#fff', fontSize: 15 },
  quick: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10 },
  button: {
    padding: 8,
    borderRadius: 40,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  disabled: { opacity: 0.3 },
  main: { padding: 14, backgroundColor: colors.primary },
  onPrimary: { color: colors.onPrimary, fontWeight: '700' },
  bottom: { paddingTop: 8, gap: 4, backgroundColor: 'rgba(0,0,0,0.5)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slider: { flex: 1, height: 36 },
  text: { color: '#fff', fontSize: 12 },
  speeds: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  pillActive: { backgroundColor: colors.primary },
});