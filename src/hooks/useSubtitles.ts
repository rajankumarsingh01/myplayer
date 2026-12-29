import { useEffect, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import {
  deleteSubtitle,
  getOffset,
  loadCues,
  parseSrt,
  storeOffset,
  storeSubtitle,
  type Cue,
} from '../utils/subtitles';

export function useSubtitles(videoId: string, position: number) {
  const [cues, setCues] = useState<Cue[]>([]);
  const [offset, setOffset] = useState(() => getOffset(videoId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadCues(videoId)
      .then((loaded) => {
        if (active) setCues(loaded);
      })
      .catch(() => {
        if (active) setError('Couldn’t read the saved subtitle');
      });
    return () => {
      active = false;
    };
  }, [videoId]);

  const time = position - offset;
  const current = cues.find((c) => time >= c.start && time <= c.end);

  const pick = async () => {
    setError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      if (!asset.name.toLowerCase().endsWith('.srt')) {
        setError('Please choose an .srt file');
        return;
      }

      const content = await new File(asset.uri).text();
      const parsed = parseSrt(content);
      if (parsed.length === 0) {
        setError('No subtitles found in this file');
        return;
      }

      await storeSubtitle(videoId, content);
      setCues(parsed);
    } catch {
      setError('Couldn’t open the file');
    }
  };

  const shift = (seconds: number) => {
    const next = Math.round((offset + seconds) * 10) / 10;
    setOffset(next);
    storeOffset(videoId, next);
  };

  const remove = async () => {
    await deleteSubtitle(videoId);
    setCues([]);
    setOffset(0);
  };

  return {
    text: current?.text ?? null,
    loaded: cues.length > 0,
    offset,
    error,
    pick,
    shift,
    remove,
  };
}