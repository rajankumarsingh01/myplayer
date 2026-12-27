import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Brightness from 'expo-brightness';
import * as ScreenOrientation from 'expo-screen-orientation';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import PlayerView from '../components/player/PlayerView';
import { useVideoLibrary } from '../context/VideoLibraryContext';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Player'>;

export default function PlayerScreen({ route, navigation }: Props) {
  const { videos } = useVideoLibrary();
  const brightnessRef = useRef(0.5);
  const landscape = useRef(false);

  const video = videos.find((v) => v.id === route.params.videoId);
  const siblings = video
    ? videos.filter((v) => v.folderId === video.folderId)
    : [];
  const index = siblings.findIndex((v) => v.id === video?.id);
  const prev = index > 0 ? siblings[index - 1] : undefined;
  const next = index >= 0 ? siblings[index + 1] : undefined;

  useEffect(() => {
    Brightness.getBrightnessAsync().then((value) => {
      if (value >= 0) brightnessRef.current = value;
    });

    return () => {
      ScreenOrientation.unlockAsync();
      Brightness.restoreSystemBrightnessAsync();
    };
  }, []);

  const rotate = () => {
    landscape.current = !landscape.current;
    ScreenOrientation.lockAsync(
      landscape.current
        ? ScreenOrientation.OrientationLock.LANDSCAPE
        : ScreenOrientation.OrientationLock.PORTRAIT_UP,
    );
  };

  if (!video) {
    return (
      <View style={styles.center}>
        <Text style={styles.text}>Video nahi mili</Text>
      </View>
    );
  }

  return (
    <PlayerView
      key={video.id}
      video={video}
      brightnessRef={brightnessRef}
      hasPrev={!!prev}
      hasNext={!!next}
      onPrev={() => prev && navigation.setParams({ videoId: prev.id })}
      onNext={() => next && navigation.setParams({ videoId: next.id })}
      onBack={() => navigation.goBack()}
      onRotate={rotate}
    />
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000',
  },
  text: { color: '#fff' },
});