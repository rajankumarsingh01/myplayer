import { useState } from 'react';
import { getMarks, saveMarks, type Mark } from '../utils/studyStore';

export function useStudy(videoId: string) {
  const [marks, setMarks] = useState<Mark[]>(() => getMarks(videoId));
  const [a, setA] = useState<number | null>(null);
  const [b, setB] = useState<number | null>(null);

  const update = (next: Mark[]) => {
    setMarks(next);
    saveMarks(videoId, next);
  };

  const add = (time: number, note: string) => {
    const mark = { id: String(Date.now()), time, note: note.trim() };
    update([...marks, mark].sort((x, y) => x.time - y.time));
  };

  const remove = (id: string) => update(marks.filter((m) => m.id !== id));

  const setStart = (time: number) => {
    setA(time);
    if (b !== null && b < time + 1) setB(null);
  };

  const setEnd = (time: number) => {
    if (a === null || time < a + 1) return false;
    setB(time);
    return true;
  };

  const clearLoop = () => {
    setA(null);
    setB(null);
  };

  return { marks, a, b, add, remove, setStart, setEnd, clearLoop };
}