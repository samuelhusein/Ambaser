// Choosing and reading lyrics from an LRCLIB search. No Electron imports so it can be unit tested.
import type { LyricLine } from './types';

const CLOSE_SECONDS = 3; // another version of a song differs by more
const MAX_LINES = 500;
const MAX_LINE = 300;

// "[01:02.50]text" lines; a line sung more than once can have several times.
function readSynced(text: string): LyricLine[] {
  const lines = text.split('\n').flatMap((line): LyricLine[] => {
    const match = /^((?:\[\d+:\d+(?:\.\d+)?\]\s*)+)(.*)$/.exec(line.trim());
    if (!match) return [];
    return [...match[1].matchAll(/\[(\d+):([\d.]+)\]/g)].map(([, minutes, seconds]) => ({ time: Number(minutes) * 60 + Number(seconds), text: match[2].slice(0, MAX_LINE) }));
  });
  return lines.sort((a, b) => (a.time ?? 0) - (b.time ?? 0)).slice(0, MAX_LINES);
}

// The answer is from the internet, so every field is checked. Timed lyrics are preferred, then the version
// closest in length. Without a known length (0) the first one is used. Empty when nothing fits.
export function pickLyrics(results: unknown, duration: number): LyricLine[] {
  const found = (Array.isArray(results) ? results : [])
    .filter((r) => typeof r === 'object' && r !== null)
    .map((r) => ({
      off: duration && typeof r.duration === 'number' ? Math.abs(r.duration - duration) : duration ? Infinity : 0,
      synced: typeof r.syncedLyrics === 'string' ? readSynced(r.syncedLyrics) : [],
      plain: typeof r.plainLyrics === 'string' ? r.plainLyrics.trim() : '',
    }))
    .filter((r) => r.off <= CLOSE_SECONDS && (r.synced.length > 0 || r.plain))
    .sort((a, b) => Number(b.synced.length > 0) - Number(a.synced.length > 0) || a.off - b.off);
  if (found.length === 0) return [];
  if (found[0].synced.length > 0) return found[0].synced;
  return found[0].plain.split('\n').slice(0, MAX_LINES).map((text: string) => ({ time: null, text: text.trim().slice(0, MAX_LINE) }));
}
