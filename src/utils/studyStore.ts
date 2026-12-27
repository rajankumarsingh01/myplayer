import Storage from 'expo-sqlite/kv-store';

export type Mark = { id: string; time: number; note: string };

const key = (videoId: string) => `marks:${videoId}`;

export function getMarks(videoId: string): Mark[] {
  try {
    return JSON.parse(Storage.getItemSync(key(videoId)) ?? '[]');
  } catch {
    return [];
  }
}

export function saveMarks(videoId: string, marks: Mark[]) {
  Storage.setItemSync(key(videoId), JSON.stringify(marks));
}