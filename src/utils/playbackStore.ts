import Storage from 'expo-sqlite/kv-store';

const key = (id: string) => `position:${id}`;

export function getPosition(id: string): number {
  return Number(Storage.getItemSync(key(id))) || 0;
}

export function savePosition(id: string, position: number, duration: number) {
  const finished = duration > 0 && position > duration - 5;

  if (position < 5 || finished) {
    Storage.removeItemSync(key(id));
  } else {
    Storage.setItemSync(key(id), String(position));
  }
}