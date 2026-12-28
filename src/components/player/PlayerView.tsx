import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Animated, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView, type AudioTrack, type SubtitleTrack } from 'expo-video';
import Storage from 'expo-sqlite/kv-store';
import { GestureDetector } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import MorePanel, { type Tile } from './MorePanel';
import OptionPanel from './OptionPanel';
import PlayerControls from './PlayerControls';
import StudyPanel from './StudyPanel';
import SubtitlePanel from './SubtitlePanel';
import WatchPanel from './WatchPanel';
import { useWatchSync } from '../../hooks/useWatchSync';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { usePlayerGestures } from '../../hooks/usePlayerGestures';
import { useStudy } from '../../hooks/useStudy';
import SoundPanel from '../SoundPanel';
import { useSound } from '../../utils/soundStore';
import { useSubtitles } from '../../hooks/useSubtitles';
import { useZoom } from '../../hooks/useZoom';
import type { VideoItem } from '../../types/media';
import { formatDuration } from '../../utils/format';
import { getPosition, savePosition } from '../../utils/playbackStore';
import { getSleep, setSleep, type Sleep } from '../../utils/sleepTimer';

const FITS = ['contain', 'cover', 'fill'] as const;
const BACKGROUND_KEY = 'background-play';
const NIGHT_KEY = 'night-mode';
const LOOP_KEY = 'loop-mode';
const LOOPS = ['next', 'one', 'all', 'stop'] as const;
const LOOP_LABELS = {
  next: 'Agli video',
  one: 'Yahi repeat',
  all: 'Folder repeat',
  stop: 'Khatam par ruko',
} as const;
const SLEEP_MINUTES = [15, 30, 45, 60];

type Panel = 'speed' | 'audio' | 'subs' | 'more' | 'sleep' | 'sound' | 'study' | 'watch' | null;

type Track = AudioTrack | SubtitleTrack;

const trackKey = (track: Track) => track.id ?? `${track.language}-${track.label}`;

const trackName = (track: Track, index: number) =>
  track.label || track.name || track.language || `Track ${index + 1}`;

type Props = {
  video: VideoItem;
  brightnessRef: RefObject<number>;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onFirst: () => void;
  onBack: () => void;
  onRotate: () => string;
};

export default function PlayerView({
  video,
  brightnessRef,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onFirst,
  onBack,
  onRotate,
}: Props) {
  const [resumeFrom] = useState(() => getPosition(video.id));
  const [position, setPosition] = useState(resumeFrom);
  const [duration, setDuration] = useState(video.duration);
  const [playing, setPlaying] = useState(true);
  const [failed, setFailed] = useState(false);
  const [visible, setVisible] = useState(true);
  const [locked, setLocked] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [panel, setPanel] = useState<Panel>(null);
  const [fit, setFit] = useState(0);
  const [touch, setTouch] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showResume, setShowResume] = useState(resumeFrom > 0);
  const [picking, setPicking] = useState(false);
  const [inPip, setInPip] = useState(false);
  const [mirror, setMirror] = useState(false);
  const [embedded, setEmbedded] = useState(false);
  const [, setTrackVersion] = useState(0);
  const [sleep, setSleepState] = useState<Sleep>(getSleep);
  const [night, setNight] = useState(() => Storage.getItemSync(NIGHT_KEY) === 'on');
  const [loop, setLoop] = useState<(typeof LOOPS)[number]>(
    () => LOOPS.find((m) => m === Storage.getItemSync(LOOP_KEY)) ?? 'next',
  );
  const [background, setBackground] = useState(
    () => Storage.getItemSync(BACKGROUND_KEY) === 'on',
  );

  const viewRef = useRef<VideoView>(null);
  const positionRef = useRef(resumeFrom);
  const durationRef = useRef(video.duration);
  const savedRef = useRef(resumeFrom);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const subtitles = useSubtitles(video.id, position);
  const study = useStudy(video.id);
  const zoom = useZoom();
  const { pause: pauseAudio } = useAudioPlayer();

  useEffect(() => {
    pauseAudio();
  }, [pauseAudio]);

  const player = useVideoPlayer(
    { uri: video.uri, metadata: { title: video.filename } },
    (p) => {
      p.timeUpdateEventInterval = 0.2;
      p.preservesPitch = true;
      if (resumeFrom > 0) p.currentTime = resumeFrom;
      p.play();
    },
  );

  useEffect(() => {
    player.staysActiveInBackground = background;
    player.showNowPlayingNotification = background;
  }, [player, background]);

  useEffect(() => {
    player.loop = loop === 'one' && sleep !== 'end';
  }, [player, loop, sleep]);

  const sound = useSound(player);

  const showFeedback = (text: string | null, autoHide?: boolean) => {
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    setFeedback(text);
    if (autoHide) {
      feedbackTimer.current = setTimeout(() => setFeedback(null), 700);
    }
  };

  const changeSleep = (next: Sleep) => {
    setSleep(next);
    setSleepState(next);
  };

  const fireSleep = () => {
    changeSleep(null);
    player.pause();
    setVisible(true);
    showFeedback('Sleep timer: video rok di', true);
  };

  useEffect(() => {
    if (!sleep || sleep === 'end') return;
    const timer = setTimeout(fireSleep, Math.max(0, sleep.at - Date.now()));
    return () => clearTimeout(timer);
  }, [sleep]);

  const save = useCallback(() => {
    savedRef.current = positionRef.current;
    savePosition(video.id, positionRef.current, durationRef.current);
  }, [video.id]);

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    // background me setTimeout late ho sakta hai
    if (sleep && sleep !== 'end' && Date.now() >= sleep.at) fireSleep();
    // A-B repeat
    if (study.a !== null && study.b !== null && currentTime >= study.b) {
      player.currentTime = study.a;
      return;
    }
    positionRef.current = currentTime;
    setPosition(currentTime);
    if (Math.abs(currentTime - savedRef.current) >= 5) save();
  });

  useEventListener(player, 'sourceLoad', (event) => {
    if (event.duration > 0) {
      durationRef.current = event.duration;
      setDuration(event.duration);
    }
  });

  useEventListener(player, 'playingChange', ({ isPlaying }) => {
    setPlaying(isPlaying);
    if (!isPlaying) save();
  });

  useEventListener(player, 'statusChange', ({ status }) => {
    setFailed(status === 'error');
  });

  useEventListener(player, 'playToEnd', () => {
    if (study.a !== null && study.b !== null) {
      player.currentTime = study.a;
      player.play();
      return;
    }
    positionRef.current = durationRef.current;
    save();

    if (sleep === 'end') {
      changeSleep(null);
      setVisible(true);
    } else if (loop === 'one') {
      player.replay();
    } else if (loop === 'stop') {
      setVisible(true);
    } else if (hasNext) {
      onNext();
    } else if (loop === 'all') {
      if (hasPrev) onFirst();
      else player.replay();
    } else {
      setVisible(true);
    }
  });

  useEffect(() => save, [save]);

  const watch = useWatchSync(player);

  useEffect(
    () => () => {
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!visible || !playing || scrubbing || panel) return;
    const timer = setTimeout(() => setVisible(false), 3500);
    return () => clearTimeout(timer);
  }, [visible, playing, scrubbing, panel, touch, locked]);

  useEffect(() => {
    if (!showResume) return;
    const timer = setTimeout(() => setShowResume(false), 5000);
    return () => clearTimeout(timer);
  }, [showResume]);

  useEffect(() => {
    if (!locked && !panel) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (locked) setVisible(true);
      else setPanel(null);
      return true;
    });
    return () => sub.remove();
  }, [locked, panel]);

  const toggle = (next: Panel) => setPanel((open) => (open === next ? null : next));

  const seekTo = (time: number) => {
    const target = Math.min(durationRef.current, Math.max(0, time));
    player.currentTime = target;
    positionRef.current = target;
    setPosition(target);
    setTouch((n) => n + 1);
  };

  const playPause = () => {
    if (player.playing) player.pause();
    else if (positionRef.current >= durationRef.current - 0.5) player.replay();
    else player.play();
  };

  const pickSubtitle = async () => {
    const wasPlaying = player.playing;
    player.pause();
    setPicking(true);
    // Auto PiP band hone ke liye ek render ka time
    await new Promise((resolve) => setTimeout(resolve, 150));
    try {
      player.subtitleTrack = null;
      setEmbedded(false);
      await subtitles.pick();
    } finally {
      setPicking(false);
      if (wasPlaying) player.play();
    }
  };

  const startPip = async () => {
    try {
      zoom.reset();
      await viewRef.current?.startPictureInPicture();
    } catch {
      showFeedback('Is phone par PiP nahi chalta', true);
    }
  };

  const toggleBackground = () => {
    const next = !background;
    setBackground(next);
    Storage.setItemSync(BACKGROUND_KEY, next ? 'on' : 'off');
    showFeedback(next ? 'Background play on' : 'Background play off', true);
  };

  const audioOptions = () =>
    player.availableAudioTracks.map((track, index) => ({
      key: trackKey(track),
      label: trackName(track, index),
      selected: !!player.audioTrack && trackKey(player.audioTrack) === trackKey(track),
    }));

  const selectAudio = (key: string) => {
    const track = player.availableAudioTracks.find((t) => trackKey(t) === key);
    if (!track) return;
    player.audioTrack = track;
    setTrackVersion((n) => n + 1);
    setPanel(null);
  };

  const subtitleOptions = () => {
    const selected = player.subtitleTrack;
    return [
      { key: 'off', label: 'Band', selected: !selected },
      ...player.availableSubtitleTracks.map((track, index) => ({
        key: trackKey(track),
        label: trackName(track, index),
        selected: !!selected && trackKey(selected) === trackKey(track),
      })),
    ];
  };

  const selectSubtitle = (key: string) => {
    const track = player.availableSubtitleTracks.find((t) => trackKey(t) === key) ?? null;
    player.subtitleTrack = track;
    setEmbedded(!!track);
    setTrackVersion((n) => n + 1);
  };

  const sleepOptions = [
    { key: 'off', label: 'Band', selected: !sleep },
    ...SLEEP_MINUTES.map((minutes) => ({
      key: String(minutes),
      label: `${minutes} minute`,
      selected: !!sleep && sleep !== 'end' && sleep.minutes === minutes,
    })),
    { key: 'end', label: 'Yeh video khatam hone par', selected: sleep === 'end' },
  ];

  const selectSleep = (key: string) => {
    if (key === 'off') changeSleep(null);
    else if (key === 'end') changeSleep('end');
    else {
      const minutes = Number(key);
      changeSleep({ at: Date.now() + minutes * 60000, minutes });
    }
    setPanel(null);
  };

  const tiles: Tile[] = [
    {
      key: 'night',
      icon: night ? 'moon' : 'moon-outline',
      label: 'Night mode',
      active: night,
      onPress: () => {
        setNight(!night);
        Storage.setItemSync(NIGHT_KEY, night ? 'off' : 'on');
      },
    },
    {
      key: 'mirror',
      icon: 'swap-horizontal',
      label: 'Mirror',
      active: mirror,
      onPress: () => setMirror(!mirror),
    },
    {
      key: 'loop',
      icon: 'repeat',
      label: LOOP_LABELS[loop],
      active: loop !== 'next',
      onPress: () => {
        const next = LOOPS[(LOOPS.indexOf(loop) + 1) % LOOPS.length];
        setLoop(next);
        Storage.setItemSync(LOOP_KEY, next);
      },
    },
    {
      key: 'sleep',
      icon: 'timer-outline',
      label: 'Sleep timer',
      active: !!sleep,
      onPress: () => setPanel('sleep'),
    },
    {
      key: 'sound',
      icon: 'options-outline',
      label: 'Equalizer',
      active: sound.boost > 0 || sound.preset !== 'Flat',
      onPress: () => setPanel('sound'),
    },
    {
      key: 'study',
      icon: 'school-outline',
      label: 'Notes / A-B',
      active: study.a !== null,
      onPress: () => setPanel('study'),
    },
    {
      key: 'watch',
      icon: 'people-outline',
      label: 'Saath dekho',
      active: watch.role !== 'none',
      onPress: () => setPanel('watch'),
    },
  ];

  const gesture = usePlayerGestures({
    player,
    locked,
    zoom,
    positionRef,
    durationRef,
    brightnessRef,
    onTap: () => {
      if (panel) setPanel(null);
      else setVisible((v) => !v);
    },
    onSeek: seekTo,
    onFeedback: showFeedback,
  });

  const controlsShown = visible && !locked && (panel === null || panel === 'speed');

  return (
    <View style={styles.screen}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transform: [
              { translateX: zoom.values.x },
              { translateY: zoom.values.y },
              { scale: zoom.values.scale },
              { scaleX: mirror ? -1 : 1 },
            ],
          },
        ]}
      >
        <VideoView
          ref={viewRef}
          player={player}
          style={StyleSheet.absoluteFill}
          surfaceType="textureView"
          contentFit={FITS[fit]}
          nativeControls={false}
          allowsPictureInPicture
          startsPictureInPictureAutomatically={
            playing && !background && !picking && panel !== 'study' && panel !== 'watch'
          }
          onPictureInPictureStart={() => {
            zoom.reset();
            setInPip(true);
          }}
          onPictureInPictureStop={() => setInPip(false)}
        />
      </Animated.View>

      {!inPip && (
        <>
          {night && <View style={[StyleSheet.absoluteFill, styles.night]} pointerEvents="none" />}

          <GestureDetector gesture={gesture}>
            <View style={StyleSheet.absoluteFill} collapsable={false} />
          </GestureDetector>

          {subtitles.text && !embedded && (
            <View
              style={[styles.subtitleBox, { bottom: visible ? 150 : 36 }]}
              pointerEvents="none"
            >
              <Text style={styles.subtitle}>{subtitles.text}</Text>
            </View>
          )}

          {controlsShown && (
            <PlayerControls
              title={video.filename}
              playing={playing}
              position={position}
              duration={duration}
              speed={speed}
              speedOpen={panel === 'speed'}
              background={background}
              zoomed={zoom.zoomed}
              hasPrev={hasPrev}
              hasNext={hasNext}
              onBack={onBack}
              onAudio={() => setPanel('audio')}
              onSubtitles={() => setPanel('subs')}
              onMore={() => setPanel('more')}
              onRotate={() => showFeedback(onRotate(), true)}
              onPip={startPip}
              onBackground={toggleBackground}
              onResetZoom={zoom.reset}
              onFit={() => {
                const next = (fit + 1) % FITS.length;
                setFit(next);
                showFeedback(FITS[next], true);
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
              onToggleSpeed={() => toggle('speed')}
              onSpeed={(value) => {
                player.playbackRate = value;
                setSpeed(value);
                setPanel(null);
              }}
            />
          )}

          {panel === 'more' && <MorePanel tiles={tiles} onClose={() => setPanel(null)} />}

          {panel === 'audio' && (
            <OptionPanel
              title="Audio track"
              options={audioOptions()}
              empty="Is video me koi audio track nahi mila"
              onSelect={selectAudio}
              onClose={() => setPanel(null)}
            />
          )}

          {panel === 'sound' && (
            <View style={styles.soundBox}>
              <SoundPanel player={player} onClose={() => setPanel(null)} />
            </View>
          )}

          {panel === 'sleep' && (
            <OptionPanel
              title="Sleep timer"
              options={sleepOptions}
              onSelect={selectSleep}
              onClose={() => setPanel(null)}
            />
          )}

          {panel === 'subs' && (
            <SubtitlePanel
              tracks={subtitleOptions()}
              onSelectTrack={selectSubtitle}
              loaded={subtitles.loaded}
              offset={subtitles.offset}
              error={subtitles.error}
              onPick={pickSubtitle}
              onShift={subtitles.shift}
              onRemove={subtitles.remove}
              onClose={() => setPanel(null)}
            />
          )}

          {panel === 'watch' && (
            <WatchPanel
              role={watch.role}
              qr={watch.qr}
              peers={watch.peers}
              status={watch.status}
              busy={watch.busy}
              onHost={watch.host}
              onJoin={watch.join}
              onStop={watch.stop}
              onClose={() => setPanel(null)}
            />
          )}

          {panel === 'study' && (
            <StudyPanel
              title={video.filename}
              position={position}
              playing={playing}
              marks={study.marks}
              a={study.a}
              b={study.b}
              onAdd={(time, note) => {
                study.add(time, note);
                showFeedback('Save ho gaya', true);
              }}
              onRemove={study.remove}
              onSeek={seekTo}
              onSetA={() => study.setStart(positionRef.current)}
              onSetB={() => {
                if (!study.setEnd(positionRef.current)) {
                  showFeedback('Pehle A lagao, phir aage B', true);
                }
              }}
              onClearLoop={study.clearLoop}
              onPause={() => player.pause()}
              onPlay={() => player.play()}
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
            <View style={styles.feedback} pointerEvents="none">
              <Text style={styles.feedbackText}>{feedback}</Text>
            </View>
          )}

          {showResume && !locked && !panel && (
            <Pressable
              style={styles.resume}
              onPress={() => {
                seekTo(0);
                setShowResume(false);
              }}
            >
              <Text style={styles.text}>
                {formatDuration(resumeFrom)} se shuru. Shuru se chalane ke liye dabao
              </Text>
            </Pressable>
          )}

          {failed && (
            <View style={styles.feedback}>
              <Text style={styles.feedbackText}>Yeh video is phone par nahi chal rahi</Text>
              <Pressable onPress={onBack}>
                <Text style={styles.text}>Wapas jao</Text>
              </Pressable>
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden', backgroundColor: '#000' },
  night: { backgroundColor: 'rgba(40,15,0,0.45)' },
  soundBox: {
    position: 'absolute',
    top: '8%',
    alignSelf: 'center',
    width: 320,
    maxHeight: '84%',
  },
  subtitleBox: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  subtitle: {
    color: '#fff',
    fontSize: 17,
    textAlign: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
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
  feedback: {
    position: 'absolute',
    top: '22%',
    alignSelf: 'center',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  feedbackText: { color: '#fff', fontSize: 18, fontWeight: '600' },
  resume: {
    position: 'absolute',
    bottom: 150,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  text: { color: '#fff', fontSize: 13 },
});