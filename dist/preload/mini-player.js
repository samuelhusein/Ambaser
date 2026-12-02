"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
// All the mini player's own page gets. The main process listens on that window only.
electron_1.contextBridge.exposeInMainWorld('miniPlayer', {
    onUpdate: (callback) => {
        electron_1.ipcRenderer.on('mini:update', (_event, media, theme, lyricsOn, sound, accent) => callback(media, theme, lyricsOn, sound, accent));
    },
    // The desktop behind the window, a little more than the window; null when it cannot be seen.
    onBackdrop: (callback) => {
        electron_1.ipcRenderer.on('mini:backdrop', (_event, backdrop) => callback(backdrop));
    },
    command: (command, value) => electron_1.ipcRenderer.send('mini:command', command, value ?? 0),
    // The computer's volume, where onUpdate gave it.
    setVolume: (volume) => electron_1.ipcRenderer.send('mini:volume', volume),
    setMuted: (muted) => electron_1.ipcRenderer.send('mini:mute', muted),
    showTab: () => electron_1.ipcRenderer.send('mini:show-tab'),
    // The window style only: held on an empty part, and let go.
    drag: (down) => electron_1.ipcRenderer.send('mini:drag', down),
    // The window style only: a side edge held (-1 left, 1 right), and let go (0).
    resize: (edge) => electron_1.ipcRenderer.send('mini:resize', edge),
    onSize: (callback) => {
        electron_1.ipcRenderer.on('mini:size', (_event, size) => callback(size));
    },
    // Before (false) and after (true) a change of size: the corner that stays and how much smaller to be.
    onMorph: (callback) => {
        electron_1.ipcRenderer.on('mini:morph', (_event, after, origin, scale) => callback(after, origin, scale));
    },
    onHover: (callback) => {
        electron_1.ipcRenderer.on('mini:hover', (_event, over) => callback(over));
    },
    // Resolves to whether it is locked now.
    lock: () => electron_1.ipcRenderer.invoke('mini:lock'),
    // Makes room for the lyrics in the window, or takes it away again.
    lyricsRoom: (open) => electron_1.ipcRenderer.invoke('mini:room', open),
    onSide: (callback) => {
        electron_1.ipcRenderer.on('mini:side', (_event, above) => callback(above));
    },
    // The island only: it is on screen now.
    onEnter: (callback) => {
        electron_1.ipcRenderer.once('mini:enter', () => callback());
    },
    // The island only: whether it is open.
    onExpand: (callback) => {
        electron_1.ipcRenderer.on('mini:expand', (_event, expanded) => callback(expanded));
    },
    // For the song last passed to onUpdate. Empty when there are none; rejects when they could not be fetched.
    lyrics: () => electron_1.ipcRenderer.invoke('mini:lyrics'),
});
