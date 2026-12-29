import { useEffect, useRef, useState, type RefObject } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../Text';
import * as DocumentPicker from 'expo-document-picker';
import {
  LibVlcPlayerView,
  type LibVlcPlayerViewRef,
  type MediaTracks,
  type Slave,
  type Tracks,
} from 'expo-libvlc-player';
import { Ionicons } from '@expo/vector-icons';
import OptionPanel from './OptionPanel';
import PlayerControls from './PlayerControls';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { colors } from '../../theme/colors';
import type { VideoItem } from '../../types/media';
import { safeUri } from '../../utils/mediaUri';
import { savePosition } from '../../utils/playbackStore';

const FITS = ['contain', 'cover', 'fill'] as const;

type Props = {
  video: VideoItem;
  startAt: number;
  reason: string | null;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onBack: () => void;
  onRotate: () => string;
};

export default function VlcPlayerView({
  video,
  startAt,
  reason,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onBack,
  onRotate,
}: Props) {
  const [run, setRun] = useState(0);
  const [position, setPosition] = useState(startAt);
  const [duration, setDuration] = useState(video.duration);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(true);
  const [locked, setLocked] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [fit, setFit] = useState(0);
  const [panel, setPanel] = useState<'speed' | 'audio' | 'subs' | null>(null);
  const [media, setMedia] = useState<MediaTracks | null>(null);
  const [chosen, setChosen] = useState<Tracks | undefined>(undefined);
  const [slaves, setSlaves] = useState<Slave[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [touch, setTouch] = useState(0);

  const ref = useRef<LibVlcPlayerViewRef>(null);
  const positionRef = useRef(startAt);
  const durationRef = useRef(video.duration);
  const savedRef = useRef(startAt);
  const startedRef = useRef(false);
  const endedRef = useRef(false);

  const { pause: pauseAudio } = useAudioPlayer();

  useEffect(() => {
    pauseAudio();
  }, [pauseAudio]);

  const save = () => {
    savedRef.current = positionRef.current;
    savePosition(video.id, positionRef.current, durationRef.current);
  };

  // screen band hone par jagah yaad rakho
  const saveRef: RefObject<() => void> = useRef(save);
  saveRef.current = save;
  useEffect(() => () => saveRef.current(), []);

  useEffect(() => {
    if (!visible || !playing || scrubbing || panel) return;
    const timer = setTimeout(() => setVisible(false), 3500);
    return () => clearTimeout(timer);
  }, [visible, playing, scrubbing, panel, touch, locked]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 900);
    return () => clearTimeout(timer);
  }, [feedback]);

  useEffect(() => {
    if (!locked && !panel) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (locked) setVisible(true);
      else setPanel(null);
      return true;
    });
    return () => sub.remove();
  }, [locked, panel]);

  const fail = (message: string) => setError(message);

  const seekTo = (seconds: number) => {
    const max = durationRef.current || seconds;
    const target = Math.min(max, Math.max(0, seconds));
    positionRef.current = target;
    setPosition(target);
    setTouch((n) => n + 1);
    ref.current?.setTime(Math.round(target * 1000));
  };

  const playPause = () => {
    if (endedRef.current) {
      // khatam hone ke baad shuru se
      endedRef.current = false;
      startedRef.current = false;
      positionRef.current = 0;
      setPosition(0);
      setRun((n) => n + 1);
    } else if (playing) {
      ref.current?.pause();
    } else {
      ref.current?.play();
    }
  };

  const onStopped = () => {
    setPlaying(false);
    if (!startedRef.current) {
      fail('Couldn’t open the file');
      return;
    }
    const total = durationRef.current;
    if (total > 0 && positionRef.current >= total - 3) {
      endedRef.current = true;
      positionRef.current = total;
      save();
      if (hasNext) onNext();
      else setVisible(true);
    }
  };

  const pickSubtitle = async () => {
    const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (result.canceled) return;
    const file = result.assets[0];
    setSlaves((list) => [
      ...list,
      { type: 'subtitle', source: safeUri(file.uri), selected: true },
    ]);
    setChosen((c) => ({ audio: c?.audio }));
    setPanel(null);
  };

  const audioOptions = (media?.audio ?? []).map((track, index) => ({
    key: String(track.id),
    label: track.name || track.language || `Track ${index + 1}`,
    selected: track.selected,
  }));

  const subtitleTracks = media?.subtitle ?? [];
  const subtitleOptions = [
    { key: '-1', label: 'Off', selected: !subtitleTracks.some((t) => t.selected) },
    ...subtitleTracks.map((track, index) => ({
      key: String(track.id),
      label: track.name || track.language || `Subtitle ${index + 1}`,
      selected: track.selected,
    })),
    { key: 'file', label: 'Add from file (.srt)', selected: false },
  ];

  const controlsShown = visible && !locked && (panel === null || panel === 'speed');

  return (
    <View style={styles.screen}>
      <LibVlcPlayerView
        key={run}
        ref={ref}
        style={StyleSheet.absoluteFill}
        source={safeUri(video.uri)}
        startTime={run === 0 ? Math.round(startAt * 1000) : 0}
        rate={speed}
        contentFit={FITS[fit]}
        tracks={chosen}
        slaves={slaves}
        audioMixingMode="doNotMix"
        onPlaying={() => setPlaying(true)}
        onPaused={() => {
          setPlaying(false);
          save();
        }}
        onStopped={onStopped}
        onEncounteredError={({ message }) => {
          // chalte hue chhoti errors ko ignore karo
          if (!startedRef.current) fail(message);
        }}
        onTimeChanged={({ value }) => {
          if (value <= 0) return;
          startedRef.current = true;
          positionRef.current = value / 1000;
          // redraw at most twice a second, so the picture does not stutter
          setPosition((p) => (Math.abs(value / 1000 - p) >= 0.5 ? value / 1000 : p));
          setError(null);
          if (Math.abs(value / 1000 - savedRef.current) >= 5) save();
        }}
        onLengthChanged={({ value }) => {
          if (value <= 0) return;
          durationRef.current = value / 1000;
          setDuration(value / 1000);
        }}
        onESAdded={setMedia}
        onESSelected={setMedia}
      />

      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => {
          if (panel) setPanel(null);
          else setVisible((v) => !v);
        }}
      />

      {controlsShown && (
        <PlayerControls
          basic
          title={video.filename}
          playing={playing}
          position={position}
          duration={duration}
          speed={speed}
          speedOpen={panel === 'speed'}
          background={false}
          zoomed={false}
          hasPrev={hasPrev}
          hasNext={hasNext}
          onBack={onBack}
          onAudio={() => setPanel('audio')}
          onSubtitles={() => setPanel('subs')}
          onMore={() => {}}
          onRotate={() => setFeedback(onRotate())}
          onPip={() => {}}
          onBackground={() => {}}
          onResetZoom={() => {}}
          onFit={() => {
            const next = (fit + 1) % FITS.length;
            setFit(next);
            setFeedback(FITS[next]);
          }}
          onLock={() => {
            setLocked(true);
            setPanel(null);
          }}
          onPrev={onPrev}
          onNext={onNext}
          onSkip={(seconds) => seekTo(positionRef.current + seconds)}
          onPlayPause={playPause}
          onSeek={seekTo}
          onScrubbing={setScrubbing}
          onToggleSpeed={() => setPanel((p) => (p === 'speed' ? null : 'speed'))}
          onSpeed={(value) => {
            setSpeed(value);
            setPanel(null);
          }}
        />
      )}

      {panel === 'audio' && (
        <OptionPanel
          title="Audio track"
          options={audioOptions}
          empty="No audio tracks in this video"
          onSelect={(key) => {
            setChosen((c) => ({ ...c, audio: Number(key) }));
            setPanel(null);
          }}
          onClose={() => setPanel(null)}
        />
      )}

      {panel === 'subs' && (
        <OptionPanel
          title="Subtitle"
          options={subtitleOptions}
          onSelect={(key) => {
            if (key === 'file') {
              pickSubtitle().catch(() => setFeedback('Couldn’t open the subtitle file'));
              return;
            }
            setChosen((c) => ({ ...c, subtitle: Number(key) }));
            setPanel(null);
          }}
          onClose={() => setPanel(null)}
        />
      )}

      {visible && locked && (
        <Pressable style={styles.unlock} onPress={() => setLocked(false)}>
          <Ionicons name="lock-closed" size={24} color="#fff" />
          <Text style={styles.text}>Unlock</Text>
        </Pressable>
      )}

      {feedback && (
        <View style={styles.message} pointerEvents="none">
          <Text style={styles.messageText}>{feedback}</Text>
        </View>
      )}

      {error && (
        <View style={styles.message}>
          <Text style={styles.messageText}>Neither player engine could play this video</Text>
          {reason && <Text style={styles.small}>ExoPlayer: {reason}</Text>}
          <Text style={styles.small}>VLC: {error}</Text>
          <Pressable onPress={onBack} hitSlop={12}>
            <Text style={styles.link}>Go back</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden', backgroundColor: '#000' },
  unlock: {
    position: 'absolute',
    left: 32,
    top: '45%',
    alignItems: 'center',
    gap: 4,
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  message: {
    position: 'absolute',
    top: '22%',
    alignSelf: 'center',
    alignItems: 'center',
    maxWidth: '85%',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.card,
  },
  messageText: { color: '#fff', fontSize: 16, fontWeight: '600', textAlign: 'center' },
  small: { color: '#bbb', fontSize: 12, textAlign: 'center' },
  link: { color: colors.primary, fontSize: 14 },
  text: { color: '#fff', fontSize: 13 },
});