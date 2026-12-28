import Storage from 'expo-sqlite/kv-store';

export type MediaKind = 'video' | 'audio';

export type Playlist = {
  id: string;
  name: string;
  kind: MediaKind;
  items: string[];
};

// purane "heart" wale gaane isi key me the
const FAVORITES_KEY = 'playlist';
const PLAYLISTS_KEY = 'playlists';

function read<T>(key: string, fallback: T): T {
  try {
    const value = Storage.getItemSync(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

const write = (key: string, value: unknown) =>
  Storage.setItemSync(key, JSON.stringify(value));

export const getFavorites = () => read<string[]>(FAVORITES_KEY, []);

export function toggleFavorite(id: string) {
  const list = getFavorites();
  write(
    FAVORITES_KEY,
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
  );
}

const allPlaylists = () => read<Playlist[]>(PLAYLISTS_KEY, []);

export const getPlaylists = (kind: MediaKind) =>
  allPlaylists().filter((p) => p.kind === kind);

export function createPlaylist(kind: MediaKind, name: string): string {
  const id = String(Date.now());
  write(PLAYLISTS_KEY, [...allPlaylists(), { id, kind, name, items: [] }]);
  return id;
}

export function deletePlaylist(playlistId: string) {
  write(PLAYLISTS_KEY, allPlaylists().filter((p) => p.id !== playlistId));
}

function changeItems(playlistId: string, change: (items: string[]) => string[]) {
  write(
    PLAYLISTS_KEY,
    allPlaylists().map((p) =>
      p.id === playlistId ? { ...p, items: change(p.items) } : p,
    ),
  );
}

export const addToPlaylist = (playlistId: string, id: string) =>
  changeItems(playlistId, (items) => (items.includes(id) ? items : [...items, id]));

export const removeFromPlaylist = (playlistId: string, id: string) =>
  changeItems(playlistId, (items) => items.filter((x) => x !== id));

export function getItems(playlistId: string): string[] {
  if (playlistId === 'favorites') return getFavorites();
  return allPlaylists().find((p) => p.id === playlistId)?.items ?? [];
}

// file delete hone par har jagah se hatao
export function forgetItem(id: string) {
  write(FAVORITES_KEY, getFavorites().filter((x) => x !== id));
  write(
    PLAYLISTS_KEY,
    allPlaylists().map((p) => ({ ...p, items: p.items.filter((x) => x !== id) })),
  );
}