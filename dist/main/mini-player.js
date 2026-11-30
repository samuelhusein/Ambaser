"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasMiniPlayer = exports.inMiniPlayer = void 0;
exports.closeAutoMiniPlayer = closeAutoMiniPlayer;
exports.openMiniPlayer = openMiniPlayer;
// A small window that stays on top and controls one tab's player. Spotify and other audio players have no
// video for picture-in-picture, and Electron cannot open the pages' own mini players (Document Picture-in-Picture).
const electron_1 = require("electron");
const path = __importStar(require("path"));
const lyrics_1 = require("../shared/lyrics");
const store_1 = require("./store");
const WIDTH = 440;
const HEIGHT = 112;
const LYRICS_HEIGHT = 260; // also in mini-player.css
// Resizing a transparent window shows its old picture in the wrong place for a moment. So the window always
// has room for the lyrics, and the part not in use is cut off: it is not drawn, and clicks go through it.
// shortcut: macOS cannot cut windows, so there it is resized; not yet checked on a Mac for that flicker.
const CUT = process.platform !== 'darwin';
const MARGIN = 24;
let current = null;
// Its tab must not go to sleep, or a paused song could not be resumed from here.
const inMiniPlayer = (page) => current?.page === page;
exports.inMiniPlayer = inMiniPlayer;
const hasMiniPlayer = () => current !== null;
exports.hasMiniPlayer = hasMiniPlayer;
// Closes the one that opened by itself while this browser window was out of sight; one the user opened stays.
function closeAutoMiniPlayer(parent) {
    if (current?.auto && current.parent === parent)
        current.win.destroy();
}
// Only with the setting on. Runs for each song while the mini player is open, so that the lyrics open at once. LRCLIB gets the
// title and first artist, without cookies. A page that names no artist is not asked about: its "title"
// can be just the name of the page.
async function fetchLyrics(ses, media) {
    if (!media?.title || !media.artist)
        return [];
    const query = new URLSearchParams({ track_name: media.title, artist_name: media.artist.split(', ')[0] });
    const response = await ses.fetch(`https://lrclib.net/api/search?${query}`, { credentials: 'omit', signal: AbortSignal.timeout(10000) });
    if (!response.ok)
        throw new Error(`lrclib.net answered ${response.status}`);
    return (0, lyrics_1.pickLyrics)(await response.json(), media.duration);
}
// There is one mini player: opening it for another tab replaces it. It closes with its tab.
// With `auto` it opened by itself, so it does not take the keyboard from the app in use.
function openMiniPlayer(parent, page, player, auto) {
    current?.win.destroy();
    const { x, y, width, height } = electron_1.screen.getDisplayMatching(parent.getBounds()).workArea;
    const win = new electron_1.BrowserWindow({
        width: WIDTH,
        height: HEIGHT + (CUT ? LYRICS_HEIGHT : 0),
        x: x + width - WIDTH - MARGIN,
        y: y + height - HEIGHT - MARGIN - (CUT ? LYRICS_HEIGHT : 0),
        frame: false,
        // The page draws the glass. Windows' own (acrylic) turns solid when its window is not focused, as this one rarely is.
        transparent: true,
        resizable: false,
        minimizable: false,
        maximizable: false,
        fullscreenable: false,
        skipTaskbar: true,
        alwaysOnTop: true,
        show: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            preload: path.join(__dirname, '../preload/mini-player.js'),
            session: page.session, // the artwork loads through the tab's own proxy, and incognito leaves nothing behind
        },
    });
    current = { win, page, parent, auto };
    const wc = win.webContents;
    wc.setIgnoreMenuShortcuts(true); // Ctrl+W and the like would act on a browser window behind it
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', (event) => event.preventDefault());
    let media = null;
    const refresh = async () => {
        media = await player.state().catch(() => null);
        if (!win.isDestroyed())
            wc.send('mini:update', media, store_1.store.appearance().theme, store_1.store.lyrics()); // settings changed meanwhile show too
    };
    wc.ipc.on('mini:command', (_event, command, value) => {
        player.command(command, value);
        setTimeout(() => void refresh(), 300); // the page needs a moment to act on it
    });
    wc.ipc.on('mini:show-tab', () => player.showTab());
    const lyricsAllowed = page.session.isPersistent(); // never from an incognito window
    wc.ipc.handle('mini:lyrics', () => (lyricsAllowed && store_1.store.lyrics() ? fetchLyrics(page.session, media) : []));
    // The room for the lyrics is above the controls, or below them near the top of the screen. The controls
    // themselves stay where they are.
    let room = false;
    let above = true;
    const arrange = (open) => {
        const at = win.getBounds();
        const top = at.y + (above && (CUT || room) ? LYRICS_HEIGHT : 0); // of the controls
        // A few pixels early: Windows does not let the top of a window be dragged off the screen.
        if (!room)
            above = top - LYRICS_HEIGHT >= electron_1.screen.getDisplayMatching({ x: at.x, y: top, width: WIDTH, height: HEIGHT }).workArea.y + 8;
        room = open;
        const full = CUT || room;
        const y = full && above ? top - LYRICS_HEIGHT : top;
        const height = full ? HEIGHT + LYRICS_HEIGHT : HEIGHT;
        if (y !== at.y || height !== at.height)
            win.setBounds({ x: at.x, y, width: WIDTH, height });
        if (CUT)
            win.setShape([{ x: 0, y: room || !above ? 0 : LYRICS_HEIGHT, width: WIDTH, height: room ? height : HEIGHT }]);
        wc.send('mini:side', above);
    };
    wc.ipc.handle('mini:room', (_event, open) => arrange(open === true));
    win.on('moved', () => {
        if (!room)
            arrange(false);
    });
    if (CUT)
        win.setShape([{ x: 0, y: LYRICS_HEIGHT, width: WIDTH, height: HEIGHT }]);
    wc.once('did-finish-load', () => arrange(false));
    wc.once('did-finish-load', () => void refresh().then(() => !win.isDestroyed() && (auto ? win.showInactive() : win.show())));
    const timer = setInterval(() => void refresh(), 1000);
    const close = () => win.destroy();
    page.once('destroyed', close);
    win.on('closed', () => {
        clearInterval(timer);
        page.off('destroyed', close);
        if (current?.win === win)
            current = null;
    });
    win.loadFile(path.join(__dirname, '../mini-player/index.html'), { query: lyricsAllowed ? { lyrics: '1' } : {} }).catch((err) => {
        if (win.isDestroyed())
            return; // closed while loading
        console.error(`mini player: ${err.message}`);
        win.destroy();
    });
}
