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
exports.reopenMiniPlayer = exports.hasMiniPlayer = exports.inMiniPlayer = void 0;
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
// has room for the lyrics, and clicks go through the part not in use. Windows cuts that part off; macOS cannot,
// so there the whole window ignores the mouse while the pointer is not on the controls.
const CUT = process.platform !== 'darwin';
const MARGIN = 24;
const ISLAND_WIDTH = 300; // closed; also in mini-player.css
const FLARE = 12; // the curve on each side where the island meets the top of the screen; also in mini-player.css
let current = null;
// Its tab must not go to sleep, or a paused song could not be resumed from here.
const inMiniPlayer = (page) => current?.page === page;
exports.inMiniPlayer = inMiniPlayer;
const hasMiniPlayer = () => current !== null;
exports.hasMiniPlayer = hasMiniPlayer;
// After its style changed in the media control center.
const reopenMiniPlayer = () => current?.reopen();
exports.reopenMiniPlayer = reopenMiniPlayer;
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
    const display = electron_1.screen.getDisplayMatching(parent.getBounds());
    const { x, y, width, height } = display.workArea;
    // The island hangs from the top of the screen, as tall as the menu bar. Electron does not tell where a notch
    // is: only the built-in screens that have one have a menu bar this tall.
    const island = process.platform === 'darwin' && store_1.store.miniIsland();
    const menuBar = y - display.bounds.y;
    const notch = display.internal && menuBar >= 32;
    const bar = Math.max(menuBar, 32);
    const fullHeight = (island ? bar : 0) + HEIGHT + LYRICS_HEIGHT;
    const windowWidth = island ? WIDTH + 2 * FLARE : WIDTH;
    const islandX = Math.round(display.bounds.x + (display.bounds.width - windowWidth) / 2);
    const win = new electron_1.BrowserWindow({
        width: windowWidth,
        height: fullHeight,
        x: island ? islandX : x + width - WIDTH - MARGIN,
        y: island ? display.bounds.y : y + height - HEIGHT - MARGIN - LYRICS_HEIGHT,
        movable: !island,
        roundedCorners: !island, // macOS would round the corners that must sit flat against the top of the screen
        frame: false,
        // The page draws the glass. Windows' own (acrylic) turns solid when its window is not focused, as this one rarely is.
        transparent: true,
        hasShadow: false, // macOS would keep the shadow of lyrics that have closed
        enableLargerThanScreen: true, // lets the empty room reach past the top of the screen on macOS
        resizable: false,
        minimizable: false,
        maximizable: false,
        fullscreenable: false,
        skipTaskbar: true,
        alwaysOnTop: true,
        // Only a panel can float over another app's full screen on macOS.
        ...(process.platform === 'darwin' ? { type: 'panel' } : {}),
        show: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            preload: path.join(__dirname, '../preload/mini-player.js'),
            session: page.session, // the artwork loads through the tab's own proxy, and incognito leaves nothing behind
        },
    });
    current = { win, page, parent, auto, reopen: () => openMiniPlayer(parent, page, player, auto) };
    // Also on every Space, full screen ones too. Without skipping the process transform the Dock icon would blink.
    if (process.platform === 'darwin')
        win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    if (island) {
        win.setAlwaysOnTop(true, 'status'); // above the menu bar
        win.setPosition(islandX, display.bounds.y); // not pushed below it
    }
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
    let ignoring = false;
    const clickThrough = () => {
        if (win.isDestroyed())
            return;
        const at = win.getBounds();
        const point = electron_1.screen.getCursorScreenPoint();
        const top = at.y + (above ? LYRICS_HEIGHT : 0);
        const ignore = !room && !(point.x >= at.x && point.x < at.x + WIDTH && point.y >= top && point.y < top + HEIGHT);
        if (ignore !== ignoring)
            win.setIgnoreMouseEvents((ignoring = ignore));
    };
    // The island opens while the pointer is on it, and closes a moment after it has left.
    let expanded = false;
    let left = 0; // when the pointer left the open island
    const hover = () => {
        if (win.isDestroyed())
            return;
        const at = win.getBounds();
        const point = electron_1.screen.getCursorScreenPoint();
        const wide = expanded ? WIDTH : ISLAND_WIDTH;
        const tall = bar + (expanded ? HEIGHT + (room ? LYRICS_HEIGHT : 0) : 0);
        const inside = Math.abs(point.x - (at.x + at.width / 2)) <= wide / 2 && point.y >= at.y && point.y < at.y + tall;
        if (inside === ignoring)
            win.setIgnoreMouseEvents((ignoring = !inside));
        if (inside)
            left = 0;
        else
            left ||= Date.now();
        const next = inside || (expanded && Date.now() - left < 400);
        if (next !== expanded)
            wc.send('mini:expand', (expanded = next));
    };
    const arrange = (open) => {
        if (island) {
            room = open;
            wc.send('mini:side', false); // the lyrics are always below
            return hover();
        }
        const at = win.getBounds();
        const top = at.y + (above ? LYRICS_HEIGHT : 0); // of the controls
        // A few pixels early: Windows does not let the top of a window be dragged off the screen.
        if (!room)
            above = top - LYRICS_HEIGHT >= electron_1.screen.getDisplayMatching({ x: at.x, y: top, width: WIDTH, height: HEIGHT }).workArea.y + 8;
        room = open;
        const y = above ? top - LYRICS_HEIGHT : top;
        if (y !== at.y)
            win.setBounds({ x: at.x, y, width: WIDTH, height: HEIGHT + LYRICS_HEIGHT });
        if (CUT)
            win.setShape([{ x: 0, y: room || !above ? 0 : LYRICS_HEIGHT, width: WIDTH, height: room ? HEIGHT + LYRICS_HEIGHT : HEIGHT }]);
        else
            clickThrough();
        wc.send('mini:side', above);
    };
    wc.ipc.handle('mini:room', (_event, open) => arrange(open === true));
    // On macOS 'moved' also comes during a drag, so this waits until the window rests.
    let rest;
    win.on('moved', () => {
        if (island)
            return;
        clearTimeout(rest);
        rest = setTimeout(() => {
            if (!room && !win.isDestroyed())
                arrange(false);
        }, 200);
    });
    const pointer = CUT ? undefined : setInterval(island ? hover : clickThrough, 50);
    if (island)
        win.setIgnoreMouseEvents((ignoring = true));
    if (CUT)
        win.setShape([{ x: 0, y: LYRICS_HEIGHT, width: WIDTH, height: HEIGHT }]);
    wc.once('did-finish-load', () => {
        expanded = false; // what was sent while loading is lost, so a pointer already on the island opens it now
        arrange(false);
    });
    wc.once('did-finish-load', () => void refresh().then(() => {
        if (win.isDestroyed())
            return;
        if (auto)
            win.showInactive();
        else
            win.show();
        if (island)
            wc.send('mini:enter'); // it drops in once there is a window to see it in
    }));
    const timer = setInterval(() => void refresh(), 1000);
    const close = () => win.destroy();
    page.once('destroyed', close);
    win.on('closed', () => {
        clearInterval(timer);
        clearInterval(pointer);
        clearTimeout(rest);
        page.off('destroyed', close);
        if (current?.win === win)
            current = null;
    });
    const query = lyricsAllowed ? { lyrics: '1' } : {};
    if (island)
        Object.assign(query, { island: String(bar), notch: notch ? '1' : '' });
    win.loadFile(path.join(__dirname, '../mini-player/index.html'), { query }).catch((err) => {
        if (win.isDestroyed())
            return; // closed while loading
        console.error(`mini player: ${err.message}`);
        win.destroy();
    });
}
