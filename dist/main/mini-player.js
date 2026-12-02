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
exports.reopenMiniPlayer = exports.hasMiniPlayer = exports.isMiniPlayer = exports.inMiniPlayer = exports.screenAccess = void 0;
exports.askScreenAccess = askScreenAccess;
exports.closeAutoMiniPlayer = closeAutoMiniPlayer;
exports.closeMiniPlayer = closeMiniPlayer;
exports.openMiniPlayer = openMiniPlayer;
// A small window that stays on top and controls one tab's player. Spotify and other audio players have no
// video for picture-in-picture, and Electron cannot open the pages' own mini players (Document Picture-in-Picture).
const electron_1 = require("electron");
const path = __importStar(require("path"));
const lyrics_1 = require("../shared/lyrics");
const mini_layout_1 = require("../shared/mini-layout");
const store_1 = require("./store");
const system_volume_1 = require("./system-volume");
// One colour of the cover, read here and not in the page: a picture's server may refuse the page's read of its pixels.
async function coverColour(session, url) {
    try {
        const bytes = Buffer.from(await (await session.fetch(url)).arrayBuffer());
        const { width, height } = electron_1.nativeImage.createFromBuffer(bytes).getSize();
        if (!width || !height)
            return '';
        const data = electron_1.nativeImage.createFromBuffer(bytes).resize({ width: 16, height: 16 }).toBitmap(); // B, G, R, A
        // The more colourful a pixel, the more it counts, so that a black or white border does not wash it out.
        const sum = [0, 0, 0];
        let total = 0;
        for (let i = 0; i + 3 < data.length; i += 4) {
            const rgb = [data[i + 2], data[i + 1], data[i]];
            const weight = (Math.max(...rgb) - Math.min(...rgb)) ** 2 + 1;
            rgb.forEach((value, channel) => (sum[channel] += value * weight));
            total += weight;
        }
        const mean = sum.map((value) => value / total);
        const lift = 235 / Math.max(...mean, 1); // bright enough to see on black
        return `rgb(${mean.map((value) => Math.round(value * lift)).join(' ')})`;
    }
    catch {
        return ''; // the theme's colour stays
    }
}
// Glass that blurs what is behind it: the part of the desktop under the window, a little more than the window
// itself so that the blur has something to blur at the edges. The window is kept out of the picture (see
// setContentProtection below). Half the screen's size is plenty, as it is blurred.
const GLASS_MS = 200;
// On battery the glass is redrawn less often: behind a blur, a slower picture hardly shows. Also in the stream (fps).
const GLASS_BATTERY_MS = 1000;
const GLASS_FPS = 15;
const GLASS_BATTERY_FPS = 5;
const GLASS_PAD = 64; // three times the blur's reach, or its edge shows as a band round the glass
const GLASS_SCALE = 0.5;
// Windows: the page streams the screen instead, and the graphics card keeps it current. Asking for a picture here
// held this whole process up for half a second each time there, so every window stuttered while the glass was on.
const LIVE = process.platform === 'win32';
// Whether the app may look at the screen. Only macOS asks; elsewhere it always may.
const screenAccess = () => (process.platform === 'darwin' ? electron_1.systemPreferences.getMediaAccessStatus('screen') : 'granted');
exports.screenAccess = screenAccess;
// Asks the first time, which is what makes macOS show its own question; after that the answer lives in System Settings.
async function askScreenAccess() {
    if (process.platform !== 'darwin')
        return 'granted';
    if ((0, exports.screenAccess)() === 'not-determined')
        await electron_1.desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).catch(() => []);
    else if ((0, exports.screenAccess)() !== 'granted')
        await electron_1.shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
    return (0, exports.screenAccess)();
}
async function desktopBehind(win) {
    const at = win.getBounds();
    const display = electron_1.screen.getDisplayMatching(at);
    const sources = await electron_1.desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(display.size.width * GLASS_SCALE), height: Math.round(display.size.height * GLASS_SCALE) } });
    const source = sources.find((s) => s.display_id === String(display.id)) ?? sources[0];
    if (!source || source.thumbnail.isEmpty())
        return null;
    const k = source.thumbnail.getSize().width / display.bounds.width;
    const x0 = Math.max(display.bounds.x, at.x - GLASS_PAD);
    const y0 = Math.max(display.bounds.y, at.y - GLASS_PAD);
    const x1 = Math.min(display.bounds.x + display.bounds.width, at.x + at.width + GLASS_PAD);
    const y1 = Math.min(display.bounds.y + display.bounds.height, at.y + at.height + GLASS_PAD);
    if (x1 <= x0 || y1 <= y0)
        return null;
    const picture = source.thumbnail.crop({ x: Math.round((x0 - display.bounds.x) * k), y: Math.round((y0 - display.bounds.y) * k), width: Math.max(1, Math.round((x1 - x0) * k)), height: Math.max(1, Math.round((y1 - y0) * k)) });
    return { url: `data:image/jpeg;base64,${picture.toJPEG(70).toString('base64')}`, width: x1 - x0, height: y1 - y0, left: at.x - x0, right: x1 - (at.x + at.width), top: at.y - y0, bottom: y1 - (at.y + at.height) };
}
// The whole screen the window is on, for streaming.
function screenBehind(at, bounds, source) {
    const fps = electron_1.powerMonitor.isOnBatteryPower() ? GLASS_BATTERY_FPS : GLASS_FPS;
    return { url: '', source, fps, width: bounds.width, height: bounds.height, left: at.x - bounds.x, right: bounds.x + bounds.width - (at.x + at.width), top: at.y - bounds.y, bottom: bounds.y + bounds.height - (at.y + at.height) };
}
const WIDTH = 440;
const HEIGHT = 112;
// The window style's sizes, largest first; also in mini-player.css. The island has only the first.
const SIZES = [
    { width: WIDTH, height: HEIGHT },
    { width: 240, height: 242 },
    { width: 180, height: 180 }, // the cover alone, with the controls over it under the pointer
];
const LYRICS_HEIGHT = 130; // room for three lines; also in mini-player.css
// Resizing a transparent window shows its old picture in the wrong place for a moment. So the window always
// has room for the lyrics, and clicks go through the part not in use. Windows cuts that part off; macOS cannot,
// so there the whole window ignores the mouse while the pointer is not on the controls.
const CUT = process.platform !== 'darwin';
const SHRINK_MS = 170; // before the window changes size; mini-player.js animates for as long
const GROW_MS = 380; // after it; also in mini-player.js
const GLIDE_MS = 300; // a dropped player going to its corner
// Reading the computer's volume asks another process, so it is read often only while the pointer is on the player.
const SOUND_MS = 1000;
const SOUND_IDLE_MS = 5000;
// Between the steps of a drag. Windows rounds a timer up to its 15.6 ms tick: 16 ms came every other tick, ~37 a second.
const TICK = 10;
const MARGIN = 24; // between a player in a corner and the edges; also in shared/mini-layout.ts
const ISLAND_WIDTH = 300; // closed; also in mini-player.css
const FLARE = 12; // the curve on each side where the island meets the top of the screen; also in mini-player.css
let current = null;
// Its tab must not go to sleep, or a paused song could not be resumed from here.
const inMiniPlayer = (page) => current?.page === page;
exports.inMiniPlayer = inMiniPlayer;
// The mini player's own page, which may stream the screen for its glass (permissions.ts).
const isMiniPlayer = (wc) => !!wc && current?.win.webContents === wc;
exports.isMiniPlayer = isMiniPlayer;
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
function closeMiniPlayer() {
    current?.win.destroy();
}
// Only with the setting on. Runs for each song while the mini player is open, so that the lyrics open at once. LRCLIB gets the
// title and first artist, without cookies. A page that names no artist is not asked about: its "title"
// can be just the name of the page.
// Answers are kept for the run, the last ones only, so that a song played again (or the player reopened) does not
// ask again. "None found" is kept too; a failure is not.
const LYRICS_KEPT = 100;
const lyricsKept = new Map();
async function fetchLyrics(ses, media) {
    if (!media?.title || !media.artist)
        return [];
    const key = JSON.stringify([media.title, media.artist, Math.round(media.duration)]);
    const kept = lyricsKept.get(key);
    if (kept)
        return kept;
    const query = new URLSearchParams({ track_name: media.title, artist_name: media.artist.split(', ')[0] });
    const response = await ses.fetch(`https://lrclib.net/api/search?${query}`, { credentials: 'omit', signal: AbortSignal.timeout(10000) });
    if (!response.ok)
        throw new Error(`lrclib.net answered ${response.status}`);
    const lines = (0, lyrics_1.pickLyrics)(await response.json(), media.duration);
    lyricsKept.set(key, lines);
    if (lyricsKept.size > LYRICS_KEPT)
        lyricsKept.delete(lyricsKept.keys().next().value);
    return lines;
}
// There is one mini player: opening it for another tab replaces it. It closes with its tab.
// With `auto` it opened by itself, so it does not take the keyboard from the app in use.
function openMiniPlayer(parent, page, player, auto) {
    current?.win.destroy();
    const display = electron_1.screen.getDisplayMatching(parent.getBounds());
    const { y } = display.workArea;
    const home = display.workArea; // off the Dock and the taskbar
    // The island hangs from the top of the screen, as tall as the menu bar. Electron does not tell where a notch
    // is: only the built-in screens that have one have a menu bar this tall.
    const island = process.platform === 'darwin' && store_1.store.miniIsland();
    const menuBar = y - display.bounds.y;
    const notch = display.internal && menuBar >= 32;
    const bar = Math.max(menuBar, 32);
    const fullHeight = (island ? bar : 0) + HEIGHT + LYRICS_HEIGHT;
    let level = island ? 0 : store_1.store.miniSize(); // in SIZES
    let size = SIZES[level];
    // Where the controls were left, kept on a screen that is still there.
    const saved = store_1.store.miniPlace();
    // It opens in a corner: the one nearest to where it was left, or else the bottom right.
    const kept = saved && electron_1.screen.getDisplayMatching({ ...saved, ...size }).workArea;
    const spot = saved && kept ? (0, mini_layout_1.corner)(saved, saved, kept, size) : { x: home.x + home.width - size.width - MARGIN, y: home.y + home.height - size.height - MARGIN };
    const windowWidth = island ? WIDTH + 2 * FLARE : size.width;
    const islandX = Math.round(display.bounds.x + (display.bounds.width - windowWidth) / 2);
    const win = new electron_1.BrowserWindow({
        width: windowWidth,
        height: fullHeight,
        x: island ? islandX : spot.x,
        y: island ? display.bounds.y : spot.y - LYRICS_HEIGHT,
        movable: false, // dragged by hand below: the system would stop the empty room, not the player, at the screen's top
        acceptFirstMouse: true,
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
    else {
        win.setAlwaysOnTop(true, 'screen-saver'); // above every other window, other apps' full-screen ones too
    }
    const wc = win.webContents;
    const glassy = store_1.store.miniGlass();
    let looking = false;
    let hidden = false; // out of every screen capture, so that the picture of what is behind it never has the player in it
    if (glassy && LIVE)
        win.setContentProtection((hidden = true)); // before it shows, so the stream never has it
    // The page is told which screen to stream and where on it the window is, again whenever it moves.
    let sources = [];
    let finding = false;
    const showScreen = () => {
        if (!glassy || !LIVE || win.isDestroyed())
            return;
        const at = win.getBounds();
        const { id, bounds } = electron_1.screen.getDisplayMatching(at);
        const source = sources.find((s) => s.display_id === String(id));
        if (source)
            return wc.send('mini:backdrop', screenBehind(at, bounds, source.id));
        if (finding)
            return;
        finding = true; // a screen plugged in since: the list is read again. Without pictures it is quick.
        electron_1.desktopCapturer
            .getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })
            .then((found) => {
            sources = found;
            finding = false;
            if (found.some((s) => s.display_id === String(id)))
                showScreen();
        })
            .catch((err) => {
            finding = false;
            console.error(`mini player glass: ${err.message}`);
        });
    };
    let lookedAt = 0;
    // Plugged in or out: the stream changes speed.
    electron_1.powerMonitor.on('on-battery', showScreen);
    electron_1.powerMonitor.on('on-ac', showScreen);
    const look = glassy && !LIVE
        ? setInterval(() => {
            if (looking || win.isDestroyed() || !win.isVisible())
                return;
            if (electron_1.powerMonitor.isOnBatteryPower() && Date.now() - lookedAt < GLASS_BATTERY_MS - 50)
                return;
            lookedAt = Date.now();
            if ((0, exports.screenAccess)() !== 'granted')
                return void (hidden || wc.send('mini:backdrop', null)); // clear until allowed
            if (!hidden) {
                win.setContentProtection((hidden = true));
                return; // a picture taken before this may have the player in it
            }
            looking = true;
            desktopBehind(win)
                .then((backdrop) => (win.isDestroyed() ? undefined : wc.send('mini:backdrop', backdrop)))
                .catch((err) => console.error(`mini player glass: ${err.message}`))
                .finally(() => (looking = false));
        }, GLASS_MS)
        : undefined;
    wc.setIgnoreMenuShortcuts(true); // Ctrl+W and the like would act on a browser window behind it
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', (event) => event.preventDefault());
    let media = null;
    let sound = null;
    let soundAt = 0; // when it was last read; 0 reads it at once
    let expanded = false; // the island is open
    let over = false; // the pointer is on the window style
    let accent = ''; // of the cover now playing; '' until read, or when it cannot be
    let accentOf = '';
    const refresh = async () => {
        // A little early, so that a timer firing a moment sooner than the interval does not skip a turn.
        const due = Date.now() - soundAt >= (over || expanded ? SOUND_MS : SOUND_IDLE_MS) - 100;
        if (due)
            soundAt = Date.now();
        const [state, read] = await Promise.all([player.state().catch(() => null), due ? (0, system_volume_1.readSound)() : null]);
        if (due)
            sound = read;
        media = state;
        const artwork = media?.artwork ?? '';
        if (artwork !== accentOf) {
            accentOf = artwork;
            accent = '';
            if (artwork) {
                void coverColour(page.session, artwork).then((colour) => {
                    if (accentOf !== artwork || win.isDestroyed())
                        return; // the next song's by now
                    accent = colour;
                    void refresh();
                });
            }
        }
        if (!win.isDestroyed())
            wc.send('mini:update', media, store_1.store.appearance().theme, store_1.store.lyrics(), sound, accent); // settings changed meanwhile show too
    };
    wc.ipc.on('mini:command', (_event, command, value) => {
        player.command(command, value);
        setTimeout(() => void refresh(), 300); // the page needs a moment to act on it
    });
    wc.ipc.on('mini:volume', (_event, value) => {
        if (typeof value !== 'number' || !Number.isFinite(value))
            return;
        if (sound)
            sound = { volume: Math.min(Math.max(value, 0), 1), muted: false }; // not the old one until the next read
        void (0, system_volume_1.setSystemVolume)(value);
    });
    wc.ipc.on('mini:mute', (_event, muted) => {
        if (sound)
            sound = { ...sound, muted: muted === true };
        void (0, system_volume_1.setSystemMuted)(muted === true).then(refresh);
    });
    wc.ipc.on('mini:show-tab', () => player.showTab());
    const readSoundNow = () => {
        soundAt = 0;
        void refresh();
    };
    const lyricsAllowed = page.session.isPersistent(); // never from an incognito window
    wc.ipc.handle('mini:lyrics', () => (lyricsAllowed && store_1.store.lyrics() ? fetchLyrics(page.session, media) : []));
    // The room for the lyrics is above the controls, or below them near the top of the screen. The controls
    // themselves stay where they are.
    let room = false;
    let above = true;
    let ignoring = false;
    const clickThrough = () => {
        if (win.isDestroyed() || drag)
            return; // letting go of the mouse mid-drag would lose the release
        const at = win.getBounds();
        const point = electron_1.screen.getCursorScreenPoint();
        const top = at.y + (above ? LYRICS_HEIGHT : 0);
        const ignore = !room && !(point.x >= at.x && point.x < at.x + size.width && point.y >= top && point.y < top + size.height);
        if (ignore !== ignoring)
            win.setIgnoreMouseEvents((ignoring = ignore));
    };
    // The island opens while the pointer is on it, and closes a moment after it has left.
    let left = 0; // when the pointer left the open island
    const hover = () => {
        if (win.isDestroyed())
            return;
        // macOS can push it below the menu bar, or leave it behind when the screens change, so it is put back.
        const screenNow = electron_1.screen.getAllDisplays().find((each) => each.id === display.id) ?? electron_1.screen.getPrimaryDisplay();
        const homeX = Math.round(screenNow.bounds.x + (screenNow.bounds.width - windowWidth) / 2);
        let at = win.getBounds();
        if (at.x !== homeX || at.y !== screenNow.bounds.y) {
            win.setAlwaysOnTop(true, 'status');
            win.setPosition(homeX, screenNow.bounds.y);
            at = win.getBounds();
        }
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
        if (next !== expanded) {
            wc.send('mini:expand', (expanded = next));
            if (next)
                readSoundNow();
        }
    };
    // Puts the controls at a place on the screen, with the room for the lyrics on the side that has space.
    const place = (spot) => {
        above = spot.y - LYRICS_HEIGHT >= electron_1.screen.getDisplayMatching({ ...spot, ...size }).workArea.y;
        win.setBounds({ x: spot.x, y: above ? spot.y - LYRICS_HEIGHT : spot.y, width: size.width, height: size.height + LYRICS_HEIGHT });
        shape();
        showScreen();
    };
    const controls = () => {
        const at = win.getBounds();
        return { x: at.x, y: at.y + (above ? LYRICS_HEIGHT : 0) };
    };
    const shape = () => {
        if (CUT)
            win.setShape([{ x: 0, y: room || !above ? 0 : LYRICS_HEIGHT, width: size.width, height: room ? size.height + LYRICS_HEIGHT : size.height }]);
        else if (!drag)
            clickThrough();
        wc.send('mini:side', above);
        wc.send('mini:size', level);
    };
    const arrange = (open) => {
        room = open;
        if (island) {
            wc.send('mini:side', false); // the lyrics are always below
            return hover();
        }
        shape();
    };
    wc.ipc.handle('mini:room', (_event, open) => arrange(open === true));
    // The player follows the pointer while the button is held, and stays on the screen the pointer is on.
    let drag;
    let origin = null; // where the controls were when the drag moved them first
    let moving = false; // gliding or changing size: a new drag waits
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const glide = async (to) => {
        const from = controls();
        const began = Date.now();
        moving = true;
        for (let done = 0; done < 1 && !win.isDestroyed();) {
            done = Math.min((Date.now() - began) / GLIDE_MS, 1);
            const eased = 1 - (1 - done) ** 3;
            place({ x: Math.round(from.x + (to.x - from.x) * eased), y: Math.round(from.y + (to.y - from.y) * eased) });
            if (done < 1)
                await pause(12);
        }
        moving = false;
    };
    const endDrag = () => {
        if (!drag)
            return;
        clearInterval(drag);
        drag = undefined;
        const began = origin;
        origin = null;
        if (!began || win.isDestroyed())
            return;
        const spot = (0, mini_layout_1.corner)(began, controls(), electron_1.screen.getDisplayNearestPoint(electron_1.screen.getCursorScreenPoint()).workArea, size);
        store_1.store.setMiniPlace(spot);
        void glide(spot);
    };
    wc.ipc.on('mini:drag', (_event, down) => {
        if (down !== true)
            return endDrag();
        if (island || drag || moving || store_1.store.miniLocked())
            return;
        const from = electron_1.screen.getCursorScreenPoint();
        const start = controls();
        let moved = false; // a click alone leaves the player, and what is saved, as they are
        drag = setInterval(() => {
            const point = electron_1.screen.getCursorScreenPoint();
            moved ||= point.x !== from.x || point.y !== from.y;
            if (!moved || win.isDestroyed())
                return;
            origin = start;
            place((0, mini_layout_1.fit)({ x: start.x + point.x - from.x, y: start.y + point.y - from.y }, electron_1.screen.getDisplayNearestPoint(point).workArea, size));
        }, TICK);
    });
    // Changes size from where the player is now. The sides nearest the screen's edges stay where they are,
    // so a player in a corner stays in it.
    const resizer = () => {
        const start = { ...controls(), ...size };
        const area = electron_1.screen.getDisplayMatching(start).workArea;
        const right = start.x + start.width / 2 > area.x + area.width / 2;
        const bottom = start.y + start.height / 2 > area.y + area.height / 2;
        // The window cannot change size smoothly, so the page does: the glass shrinks to what fits both sizes,
        // the window changes while its contents are out of sight, and the glass grows into the new size.
        return (next) => {
            if (next === level || moving)
                return;
            moving = true;
            const origin = `${right ? 'right' : 'left'} ${bottom ? 'bottom' : 'top'}`;
            const old = size;
            const target = SIZES[next];
            const scale = (from, to) => [Math.min(from.width / to.width, 1), Math.min(from.height / to.height, 1)];
            wc.send('mini:morph', false, origin, scale(target, old));
            void pause(SHRINK_MS).then(async () => {
                if (win.isDestroyed())
                    return;
                size = SIZES[(level = next)];
                const spot = (0, mini_layout_1.fit)({ x: right ? start.x + start.width - size.width : start.x, y: bottom ? start.y + start.height - size.height : start.y }, area, size);
                place(spot);
                wc.send('mini:morph', true, origin, scale(old, size));
                store_1.store.setMiniSize(level);
                store_1.store.setMiniPlace(spot);
                await pause(GROW_MS);
                moving = false;
            });
        };
    };
    // Pulling a side edge (-1 left, 1 right): the size nearest to where the edge would be if it followed the pointer.
    wc.ipc.on('mini:resize', (_event, edge) => {
        if (edge !== -1 && edge !== 1)
            return endDrag();
        if (island || drag || moving || store_1.store.miniLocked())
            return;
        const from = electron_1.screen.getCursorScreenPoint().x;
        const width = size.width;
        drag = setInterval(() => {
            if (win.isDestroyed() || moving)
                return;
            const next = (0, mini_layout_1.sizeFor)(SIZES, level, width + edge * (electron_1.screen.getCursorScreenPoint().x - from));
            if (next !== level)
                resizer()(next);
        }, TICK);
    });
    wc.ipc.handle('mini:lock', () => {
        endDrag();
        store_1.store.setMiniLocked(!store_1.store.miniLocked());
        return store_1.store.miniLocked();
    });
    const pointer = CUT ? undefined : setInterval(island ? hover : clickThrough, 50);
    if (island)
        win.setIgnoreMouseEvents((ignoring = true));
    // The cover-only size shows its controls under the pointer. Asked here: a window without focus may not hear it.
    const watch = island
        ? undefined
        : setInterval(() => {
            if (win.isDestroyed() || drag)
                return;
            const at = { ...controls(), ...size };
            const point = electron_1.screen.getCursorScreenPoint();
            const inside = point.x >= at.x && point.x < at.x + at.width && point.y >= at.y && point.y < at.y + at.height;
            if (inside === over)
                return;
            wc.send('mini:hover', (over = inside));
            if (inside)
                readSoundNow();
        }, 100);
    if (!island)
        place(spot);
    wc.once('did-finish-load', () => {
        expanded = false; // what was sent while loading is lost, so a pointer already on the island opens it now
        over = false;
        arrange(false);
        showScreen();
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
    // One at a time: a page or volume helper that is slow to answer must not pile up a refresh every second.
    let refreshing = false;
    const timer = setInterval(() => {
        if (!refreshing) {
            refreshing = true;
            void refresh().finally(() => (refreshing = false));
        }
        // Windows lets another window take the top (the taskbar, a full-screen video), so it is put back.
        if (process.platform === 'win32' && !island && !win.isDestroyed() && win.isVisible()) {
            win.setAlwaysOnTop(true, 'screen-saver');
            win.moveTop();
        }
    }, 1000);
    const close = () => win.destroy();
    page.once('destroyed', close);
    win.on('closed', () => {
        clearInterval(timer);
        clearInterval(pointer);
        clearInterval(watch);
        clearInterval(look);
        electron_1.powerMonitor.off('on-battery', showScreen);
        electron_1.powerMonitor.off('on-ac', showScreen);
        clearInterval(drag);
        page.off('destroyed', close);
        if (current?.win !== win)
            return;
        current = null;
        (0, system_volume_1.stopSystemVolume)(); // its PowerShell would otherwise stay open after the last mini player
        player.closed();
    });
    const query = lyricsAllowed ? { lyrics: '1' } : {};
    if (island)
        Object.assign(query, { island: String(bar), notch: notch ? '1' : '' });
    else if (store_1.store.miniLocked())
        query.locked = '1';
    win.loadFile(path.join(__dirname, '../mini-player/index.html'), { query }).catch((err) => {
        if (win.isDestroyed())
            return; // closed while loading
        console.error(`mini player: ${err.message}`);
        win.destroy();
    });
}
