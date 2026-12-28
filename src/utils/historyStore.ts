import Storage from 'expo-sqlite/kv-store';

const KEY = 'watch-history';
const LIMIT = 100;

export function getHistory(): string[] {
  try {
    return JSON.parse(Storage.getItemSync(KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function addHistory(id: string) {
  const next = [id, ...getHistory().filter((x) => x !== id)].slice(0, LIMIT);
  Storage.setItemSync(KEY, JSON.stringify(next));
}

export function clearHistory() {
  Storage.removeItemSync(KEY);
}