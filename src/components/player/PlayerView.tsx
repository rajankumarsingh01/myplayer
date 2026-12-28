import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import Storage from 'expo-sqlite/kv-store';
import { GestureDetector } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import PlayerControls from './PlayerControls';
import StudyPanel from './StudyPanel';
import SubtitlePanel from './SubtitlePanel';
import WatchPanel from './WatchPanel';
import { useWatchSync } from '../../hooks/useWatchSync';
import { useAudioPlayer } from '../../context/AudioPlayerContext';
import { usePlayerGestures } from '../../hooks/usePlayerGestures';
import { useStudy } from '../../hooks/useStudy';
import { useSubtitles } from '../../hooks/useSubtitles';
import type { VideoItem } from '../../types/media';
import { formatDuration } from '../../utils/format';
import { getPosition, savePosition } from '../../utils/playbackStore';

const FITS = ['contain', 'cover', 'fill'] as const;
const BACKGROUND_KEY = 'background-play';

type Props = {
  video: VideoItem;
  brightnessRef: RefObject<number>;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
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
  const [speedOpen, setSpeedOpen] = useState(false);
  const [fit, setFit] = useState(0);
  const [touch, setTouch] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showResume, setShowResume] = useState(resumeFrom > 0);
  const [subsOpen, setSubsOpen] = useState(false);
  const [studyOpen, setStudyOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [inPip, setInPip] = useState(false);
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

  const save = useCallback(() => {
    savedRef.current = positionRef.current;
    savePosition(video.id, positionRef.current, durationRef.current);
  }, [video.id]);

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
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
    if (hasNext) onNext();
    else setVisible(true);
  });

  useEffect(() => save, [save]);

  const [watchOpen, setWatchOpen] = useState(false);
  const watch = useWatchSync(player);

  useEffect(
    () => () => {
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!visible || !playing || scrubbing || speedOpen || subsOpen) return;
    const timer = setTimeout(() => setVisible(false), 3500);
    return () => clearTimeout(timer);
  }, [visible, playing, scrubbing, speedOpen, subsOpen, touch, locked]);

  useEffect(() => {
    if (!showResume) return;
    const timer = setTimeout(() => setShowResume(false), 5000);
    return () => clearTimeout(timer);
  }, [showResume]);

  useEffect(() => {
    if (!locked) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setVisible(true);
      return true;
    });
    return () => sub.remove();
  }, [locked]);

  useEffect(() => {
    if (!studyOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setStudyOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [studyOpen]);

  useEffect(() => {
    if (!watchOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setWatchOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [watchOpen]);

  const showFeedback = (text: string | null, autoHide?: boolean) => {
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    setFeedback(text);
    if (autoHide) {
      feedbackTimer.current = setTimeout(() => setFeedback(null), 700);
    }
  };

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
      await subtitles.pick();
    } finally {
      setPicking(false);
      if (wasPlaying) player.play();
    }
  };

  const startPip = async () => {
    try {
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

  const gesture = usePlayerGestures({
    player,
    locked,
    positionRef,
    durationRef,
    brightnessRef,
    onTap: () => {
      setVisible((v) => !v);
      setSpeedOpen(false);
      setSubsOpen(false);
      setStudyOpen(false);
    },
    onSeek: seekTo,
    onFeedback: showFeedback,
  });

  return (
    <View style={styles.screen}>
      <VideoView
        ref={viewRef}
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit={FITS[fit]}
        nativeControls={false}
        allowsPictureInPicture
        startsPictureInPictureAutomatically={
          playing && !background && !picking && !studyOpen && !watchOpen
        }
        onPictureInPictureStart={() => setInPip(true)}
        onPictureInPictureStop={() => setInPip(false)}
      />

      {!inPip && (
        <>
          <GestureDetector gesture={gesture}>
            <View style={StyleSheet.absoluteFill} collapsable={false} />
          </GestureDetector>

          {subtitles.text && (
            <View
              style={[styles.subtitleBox, { bottom: visible ? 170 : 36 }]}
              pointerEvents="none"
            >
              <Text style={styles.subtitle}>{subtitles.text}</Text>
            </View>
          )}

          {visible && !locked && !studyOpen && (
            <>
              <PlayerControls
                title={video.filename}
                playing={playing}
                position={position}
                duration={duration}
                speed={speed}
                speedOpen={speedOpen}
                background={background}
                hasPrev={hasPrev}
                hasNext={hasNext}
                onBack={onBack}
                onRotate={() => showFeedback(onRotate(), true)}
                onFit={() => {
                  const next = (fit + 1) % FITS.length;
                  setFit(next);
                  showFeedback(FITS[next], true);
                }}
                onLock={() => {
                  setLocked(true);
                  setSpeedOpen(false);
                  setSubsOpen(false);
                }}
                onPrev={onPrev}
                onNext={onNext}
                onSkip={(seconds) => seekTo(positionRef.current + seconds)}
                onPlayPause={playPause}
                onSeek={seekTo}
                onScrubbing={setScrubbing}
                onToggleSpeed={() => setSpeedOpen((open) => !open)}
                onSpeed={(value) => {
                  player.playbackRate = value;
                  setSpeed(value);
                  setSpeedOpen(false);
                }}
                onSubtitles={() => setSubsOpen((open) => !open)}
                onPip={startPip}
                onBackground={toggleBackground}
              />
              <Pressable
                style={styles.studyButton}
                onPress={() => {
                  setStudyOpen(true);
                  setSubsOpen(false);
                  setSpeedOpen(false);
                }}
              >
                <Ionicons name="school-outline" size={24} color="#fff" />
              </Pressable>
            </>
          )}

          {visible && !locked && !studyOpen && !watchOpen && (
            <Pressable
              style={[styles.studyButton, { top: '52%' }]}
              onPress={() => {
                setWatchOpen(true);
                setSubsOpen(false);
                setSpeedOpen(false);
              }}
            >
              <Ionicons name="people-outline" size={24} color="#fff" />
            </Pressable>
          )}

          {watchOpen && !locked && (
            <WatchPanel
              role={watch.role}
              qr={watch.qr}
              peers={watch.peers}
              status={watch.status}
              busy={watch.busy}
              onHost={watch.host}
              onJoin={watch.join}
              onStop={watch.stop}
              onClose={() => setWatchOpen(false)}
            />
          )}

          {subsOpen && !locked && (
            <SubtitlePanel
              loaded={subtitles.loaded}
              offset={subtitles.offset}
              error={subtitles.error}
              onPick={pickSubtitle}
              onShift={subtitles.shift}
              onRemove={subtitles.remove}
              onClose={() => setSubsOpen(false)}
            />
          )}

          {studyOpen && !locked && (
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
              onClose={() => setStudyOpen(false)}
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

          {showResume && !locked && !subsOpen && !studyOpen && (
            <Pressable
              style={styles.resume}
              onPress={() => {
                seekTo(0);
                setShowResume(false);
              }}
            >
              <Text style={styles.text}>
                {formatDuration(resumeFrom)} se shuru. Shuru se chalane ke liye
                dabao
              </Text>
            </Pressable>
          )}

          {failed && (
            <View style={styles.feedback}>
              <Text style={styles.feedbackText}>
                Yeh video is phone par nahi chal rahi
              </Text>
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
  screen: { flex: 1, backgroundColor: '#000' },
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
  studyButton: {
    position: 'absolute',
    right: 16,
    top: '32%',
    padding: 12,
    borderRadius: 24,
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
    bottom: 170,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  text: { color: '#fff', fontSize: 13 },
});