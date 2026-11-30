"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
// All the mini player's own page gets. The main process listens on that window only.
electron_1.contextBridge.exposeInMainWorld('miniPlayer', {
    onUpdate: (callback) => {
        electron_1.ipcRenderer.on('mini:update', (_event, media, theme, lyricsOn) => callback(media, theme, lyricsOn));
    },
    command: (command, value) => electron_1.ipcRenderer.send('mini:command', command, value ?? 0),
    showTab: () => electron_1.ipcRenderer.send('mini:show-tab'),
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
