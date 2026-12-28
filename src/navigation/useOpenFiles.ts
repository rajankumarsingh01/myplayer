import { useEffect } from 'react';
import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import Open, { type OpenedFile } from '../../modules/transfer/open';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import type { RootStackParamList } from './types';

export function useOpenFiles(
  navigation: NavigationContainerRefWithCurrent<RootStackParamList>,
  ready: boolean,
) {
  const { playList } = useAudioPlayer();

  useEffect(() => {
    if (!ready) return;

    const open = (file: OpenedFile) => {
      const id = `ext:${file.name}`;

      if (file.kind === 'audio') {
        // video chal rahi ho to pehle use band karo
        if (navigation.getCurrentRoute()?.name === 'Player') navigation.goBack();
        const title = file.name.replace(/\.[^.]+$/, '');
        playList([{ id, uri: file.uri, title, duration: 0, date: 0 }], 0);
        navigation.navigate('NowPlaying');
        return;
      }

      navigation.navigate('Player', {
        videoId: id,
        external: { uri: file.uri, name: file.name },
      });
    };

    const first = Open.takeInitial();
    if (first) open(first);

    const subscription = Open.addListener('onOpen', open);
    return () => subscription.remove();
  }, [ready, navigation, playList]);
}