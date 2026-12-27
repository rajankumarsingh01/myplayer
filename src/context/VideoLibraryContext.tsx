import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import * as MediaLibrary from 'expo-media-library/legacy';
import type { VideoFolder, VideoItem } from '../types/media';
import { getFolder } from '../utils/format';

type LibraryValue = {
  permission: MediaLibrary.PermissionResponse | null;
  videos: VideoItem[];
  folders: VideoFolder[];
  loading: boolean;
  error: string | null;
  requestAccess: () => Promise<void>;
  chooseMore: () => Promise<void>;
  reload: () => Promise<void>;
};

const VideoLibraryContext = createContext<LibraryValue | null>(null);

function toVideoItem(asset: MediaLibrary.Asset): VideoItem {
  const folder = getFolder(asset.uri);
  return {
    id: asset.id,
    uri: asset.uri,
    filename: asset.filename,
    duration: asset.duration,
    date: asset.creationTime || asset.modificationTime,
    folderId: folder.id,
    folderName: folder.name,
  };
}

async function fetchAllVideos(): Promise<VideoItem[]> {
  const all: VideoItem[] = [];
  let after: string | undefined;
  let hasMore = true;

  while (hasMore) {
    const page = await MediaLibrary.getAssetsAsync({
      mediaType: MediaLibrary.MediaType.video,
      first: 500,
      after,
      sortBy: [[MediaLibrary.SortBy.creationTime, false]],
    });
    all.push(...page.assets.map(toVideoItem));
    hasMore = page.hasNextPage;
    after = page.endCursor;
  }
  return all;
}

export function VideoLibraryProvider({ children }: { children: ReactNode }) {
  const [permission, setPermission] =
    useState<MediaLibrary.PermissionResponse | null>(null);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const again = useRef(false);

  const reload = useCallback(async () => {
    if (busy.current) {
      again.current = true;
      return;
    }
    busy.current = true;
    setLoading(true);
    setError(null);

    try {
      do {
        again.current = false;
        setVideos(await fetchAllVideos());
      } while (again.current);
    } catch {
      setError('Videos load nahi ho payi. Dobara try karo.');
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, []);

  const checkAccess = useCallback(async () => {
    const result = await MediaLibrary.getPermissionsAsync(false, ['video']);
    setPermission(result);
    if (result.granted) await reload();
  }, [reload]);

  useEffect(() => {
    checkAccess();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkAccess();
    });
    return () => sub.remove();
  }, [checkAccess]);

  const granted = permission?.granted ?? false;

  useEffect(() => {
    if (!granted) return;
    const sub = MediaLibrary.addListener(() => {
      reload();
    });
    return () => sub.remove();
  }, [granted, reload]);

  const requestAccess = useCallback(async () => {
    const result = await MediaLibrary.requestPermissionsAsync(false, ['video']);
    setPermission(result);
    if (result.granted) await reload();
  }, [reload]);

  const chooseMore = useCallback(async () => {
    await MediaLibrary.presentPermissionsPickerAsync(['video']);
    await reload();
  }, [reload]);

  const folders = useMemo(() => {
    const map = new Map<string, VideoFolder>();
    for (const video of videos) {
      const folder = map.get(video.folderId);
      if (folder) {
        folder.count += 1;
      } else {
        map.set(video.folderId, {
          id: video.folderId,
          name: video.folderName,
          count: 1,
        });
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [videos]);

  return (
    <VideoLibraryContext.Provider
      value={{
        permission,
        videos,
        folders,
        loading,
        error,
        requestAccess,
        chooseMore,
        reload,
      }}
    >
      {children}
    </VideoLibraryContext.Provider>
  );
}

export function useVideoLibrary() {
  const value = useContext(VideoLibraryContext);
  if (!value) {
    throw new Error('useVideoLibrary ko VideoLibraryProvider ke andar use karo');
  }
  return value;
}