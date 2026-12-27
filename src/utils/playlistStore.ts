import Storage from 'expo-sqlite/kv-store';

const KEY = 'playlist';

export function getPlaylist(): string[] {
  try {
    return JSON.parse(Storage.getItemSync(KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function savePlaylist(ids: string[]) {
  Storage.setItemSync(KEY, JSON.stringify(ids));
}