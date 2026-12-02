import { contextBridge, ipcRenderer } from 'electron';
import type { Backdrop } from '../main/mini-player';
import type { SystemSound } from '../main/system-volume';
import type { Appearance, LyricLine, MediaCommand, MediaInfo } from '../shared/types';

// All the mini player's own page gets. The main process listens on that window only.
contextBridge.exposeInMainWorld('miniPlayer', {
  onUpdate: (callback: (media: MediaInfo | null, theme: Appearance['theme'], lyricsOn: boolean, sound: SystemSound | null, accent: string) => void) => {
    ipcRenderer.on('mini:update', (_event, media: MediaInfo | null, theme: Appearance['theme'], lyricsOn: boolean, sound: SystemSound | null, accent: string) => callback(media, theme, lyricsOn, sound, accent));
  },
  // The desktop behind the window, a little more than the window; null when it cannot be seen.
  onBackdrop: (callback: (backdrop: Backdrop | null) => void) => {
    ipcRenderer.on('mini:backdrop', (_event, backdrop: Backdrop | null) => callback(backdrop));
  },
  command: (command: MediaCommand, value?: number) => ipcRenderer.send('mini:command', command, value ?? 0),
  // The computer's volume, where onUpdate gave it.
  setVolume: (volume: number) => ipcRenderer.send('mini:volume', volume),
  setMuted: (muted: boolean) => ipcRenderer.send('mini:mute', muted),
  showTab: () => ipcRenderer.send('mini:show-tab'),
  // The window style only: held on an empty part, and let go.
  drag: (down: boolean) => ipcRenderer.send('mini:drag', down),
  // The window style only: a side edge held (-1 left, 1 right), and let go (0).
  resize: (edge: number) => ipcRenderer.send('mini:resize', edge),
  onSize: (callback: (size: number) => void) => {
    ipcRenderer.on('mini:size', (_event, size: number) => callback(size));
  },
  // Before (false) and after (true) a change of size: the corner that stays and how much smaller to be.
  onMorph: (callback: (after: boolean, origin: string, scale: number[]) => void) => {
    ipcRenderer.on('mini:morph', (_event, after: boolean, origin: string, scale: number[]) => callback(after, origin, scale));
  },
  onHover: (callback: (over: boolean) => void) => {
    ipcRenderer.on('mini:hover', (_event, over: boolean) => callback(over));
  },
  // Resolves to whether it is locked now.
  lock: (): Promise<boolean> => ipcRenderer.invoke('mini:lock'),
  // Makes room for the lyrics in the window, or takes it away again.
  lyricsRoom: (open: boolean): Promise<void> => ipcRenderer.invoke('mini:room', open),
  onSide: (callback: (above: boolean) => void) => {
    ipcRenderer.on('mini:side', (_event, above: boolean) => callback(above));
  },
  // The island only: it is on screen now.
  onEnter: (callback: () => void) => {
    ipcRenderer.once('mini:enter', () => callback());
  },
  // The island only: whether it is open.
  onExpand: (callback: (expanded: boolean) => void) => {
    ipcRenderer.on('mini:expand', (_event, expanded: boolean) => callback(expanded));
  },
  // For the song last passed to onUpdate. Empty when there are none; rejects when they could not be fetched.
  lyrics: (): Promise<LyricLine[]> => ipcRenderer.invoke('mini:lyrics'),
});
