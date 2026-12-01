// The computer's own output volume, for the mini player. macOS only: elsewhere reading it gives null and the
// mini player keeps to the player's volume.
import { execFile } from 'child_process';

export interface SystemSound {
  volume: number; // 0 to 1
  muted: boolean;
}

const run = (script: string): Promise<string> =>
  new Promise((resolve, reject) => execFile('/usr/bin/osascript', ['-e', script], { timeout: 3000 }, (err, out) => (err ? reject(err) : resolve(out))));

export async function readSound(): Promise<SystemSound | null> {
  if (process.platform !== 'darwin') return null;
  const out = await run('get volume settings').catch(() => '');
  const volume = /output volume:(\d+)/.exec(out); // "missing value" for outputs without a volume, such as some screens
  return volume ? { volume: Number(volume[1]) / 100, muted: out.includes('output muted:true') } : null;
}

// A slider sends many changes: one runs at a time, and only the newest of those waiting follows it.
let next: string | null = null;
let busy: Promise<void> | null = null;
function apply(script: string): Promise<void> {
  next = script;
  busy ??= (async () => {
    while (next) {
      const now = next;
      next = null;
      await run(now).catch((err: Error) => console.error(`volume: ${err.message}`));
    }
    busy = null;
  })();
  return busy;
}

// Turning it up or down also unmutes, as the volume keys do.
export const setSystemVolume = (volume: number): Promise<void> => apply(`set volume output volume ${Math.round(Math.min(Math.max(volume, 0), 1) * 100)} without output muted`);
export const setSystemMuted = (muted: boolean): Promise<void> => apply(`set volume ${muted ? 'with' : 'without'} output muted`);
