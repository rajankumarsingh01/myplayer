export type Sleep = { at: number; minutes: number } | 'end' | null;

// agli video par bhi timer chalta rahe, isliye component ke bahar
let current: Sleep = null;

export function getSleep(): Sleep {
  if (current && current !== 'end' && current.at <= Date.now()) current = null;
  return current;
}

export function setSleep(next: Sleep) {
  current = next;
}