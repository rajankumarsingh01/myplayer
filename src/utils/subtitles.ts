import { File, Paths } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';

export type Cue = { start: number; end: number; text: string };

const TIMING =
  /(\d+):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d+):(\d{2}):(\d{2})[,.](\d{1,3})/;

function toSeconds(h: string, m: string, s: string, ms: string) {
  return (
    Number(h) * 3600 +
    Number(m) * 60 +
    Number(s) +
    Number(ms.padEnd(3, '0')) / 1000
  );
}

export function parseSrt(content: string): Cue[] {
  const blocks = content
    .replace(/^\uFEFF/, '')
    .replace(/\r/g, '')
    .split(/\n\n+/);
  const cues: Cue[] = [];

  for (const block of blocks) {
    const lines = block.split('\n');
    const at = lines.findIndex((line) => TIMING.test(line));
    if (at === -1) continue;

    const m = lines[at].match(TIMING)!;
    const text = lines
      .slice(at + 1)
      .join('\n')
      .replace(/<[^>]*>|\{[^}]*\}/g, '')
      .trim();

    if (text) {
      cues.push({
        start: toSeconds(m[1], m[2], m[3], m[4]),
        end: toSeconds(m[5], m[6], m[7], m[8]),
        text,
      });
    }
  }
  return cues;
}

const fileFor = (id: string) => new File(Paths.document, `subtitle-${id}.srt`);
const offsetKey = (id: string) => `subtitle-offset:${id}`;

export async function loadCues(id: string): Promise<Cue[]> {
  const file = fileFor(id);
  if (!file.exists) return [];
  return parseSrt(await file.text());
}

export async function storeSubtitle(id: string, content: string) {
  const file = fileFor(id);
  if (!file.exists) await file.create();
  await file.write(content);
}

export async function deleteSubtitle(id: string) {
  const file = fileFor(id);
  if (file.exists) await file.delete();
  Storage.removeItemSync(offsetKey(id));
}

export function getOffset(id: string): number {
  return Number(Storage.getItemSync(offsetKey(id))) || 0;
}

export function storeOffset(id: string, offset: number) {
  Storage.setItemSync(offsetKey(id), String(offset));
}