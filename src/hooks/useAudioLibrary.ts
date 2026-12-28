import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';
import * as MediaLibrary from 'expo-media-library/legacy';
import type { AudioTrack } from '../types/audio';

const MIN_SECONDS = 30;

async function readAll() {
  const tracks: AudioTrack[] = [];
  let after: string | undefined;
  let more = true;

  while (more) {
    const page = await MediaLibrary.getAssetsAsync({
      mediaType: 'audio',
      first: 500,
      after,
    });
    for (const a of page.assets) {
      if (a.duration < MIN_SECONDS) continue;
      tracks.push({
        id: a.id,
        uri: a.uri,
        title: a.filename.replace(/\.[^.]+$/, ''),
        duration: a.duration,
        date: a.modificationTime,
      });
    }
    after = page.endCursor;
    more = page.hasNextPage;
  }
  return tracks.sort((a, b) => b.date - a.date);
}

export function useAudioLibrary() {
  const [granted, setGranted] = useState(false);
  const [tracks, setTracks] = useState<AudioTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const permission = await MediaLibrary.getPermissionsAsync(false, [
        'audio',
      ]);
      setGranted(permission.granted);
      if (permission.granted) setTracks(await readAll());
      setError(null);
    } catch {
      setError('Gaane load nahi ho paaye');
    } finally {
      setLoading(false);
    }
  }, []);

  const requestAccess = useCallback(async () => {
    const result = await MediaLibrary.requestPermissionsAsync(false, ['audio']);
    if (!result.granted && !result.canAskAgain) await Linking.openSettings();
    await load();
  }, [load]);

  useEffect(() => {
    load();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => sub.remove();
  }, [load]);

  return { granted, tracks, loading, error, requestAccess, reload: load };
}