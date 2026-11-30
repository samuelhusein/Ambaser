import { contextBridge, ipcRenderer } from 'electron';
import type { Appearance, LyricLine, MediaCommand, MediaInfo } from '../shared/types';

// All the mini player's own page gets. The main process listens on that window only.
contextBridge.exposeInMainWorld('miniPlayer', {
  onUpdate: (callback: (media: MediaInfo | null, theme: Appearance['theme'], lyricsOn: boolean) => void) => {
    ipcRenderer.on('mini:update', (_event, media: MediaInfo | null, theme: Appearance['theme'], lyricsOn: boolean) => callback(media, theme, lyricsOn));
  },
  command: (command: MediaCommand, value?: number) => ipcRenderer.send('mini:command', command, value ?? 0),
  showTab: () => ipcRenderer.send('mini:show-tab'),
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
