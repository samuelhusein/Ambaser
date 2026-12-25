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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const url_1 = require("../shared/url");
const app_pages_1 = require("./app-pages");
const network_1 = require("./network");
const store_1 = require("./store");
const permissions_1 = require("./permissions");
const web_features_1 = require("./web-features");
const network_2 = require("../shared/network");
const appearance_1 = require("../shared/appearance");
const permissions_2 = require("../shared/permissions");
const suggest_1 = require("../shared/suggest");
const groups_1 = require("../shared/groups");
const version_1 = require("../shared/version");
const updates_1 = require("./updates");
const child_process_1 = require("child_process");
const util_1 = require("util");
const adblock_1 = require("./adblock");
const palette_1 = require("../shared/palette");
const google_login_1 = require("./google-login");
const profile_picker_1 = require("./profile-picker");
const mini_player_1 = require("./mini-player");
const profiles_1 = require("./profiles");
const qrcode_generator_1 = __importDefault(require("qrcode-generator"));
const downloads_1 = require("./downloads");
const wa_privacy_1 = require("./wa-privacy");
const uploads_1 = require("./uploads");
const history_1 = require("./history");
const media_1 = require("../shared/media");
const zoom_1 = require("../shared/zoom");
const MENU_REVEAL_HEIGHT = 61; // macOS menu bar (30) plus the title bar strip that slides in with it, in full screen
const CHROME_HEIGHT = 120; // tab strip 40 + toolbar 44 + pinned bar 36
const WEB_PARTITION = 'persist:browser';
const IS_MAC = process.platform === 'darwin';
const IS_WINDOWS = process.platform === 'win32';
const APP_NAME = 'Ambaser';
const ICON = path.join(__dirname, '../../assets/icon.png');
const PAGE_PRELOAD = path.join(__dirname, '../preload/page.js');
(0, app_pages_1.registerScheme)();
(0, wa_privacy_1.watchWaPrivacy)();
// DRM (Spotify, Netflix): the castLabs build of Electron fetches Widevine on first start; plain Electron has no `components`.
const { components } = require('electron');
// Lower memory use: cap the JS heap and the disk cache, and skip the spare renderer process.
electron_1.app.commandLine.appendSwitch('js-flags', '--max-old-space-size=1024');
electron_1.app.commandLine.appendSwitch('disk-cache-size', String(100 * 1024 * 1024));
electron_1.app.commandLine.appendSwitch('disable-features', 'SpareRendererForSitePerProcess');
// Chromium fetches a large file in 4 parts at once when the server allows ranges. 4 leaves 2 of the 6 connections per host for browsing.
electron_1.app.commandLine.appendSwitch('enable-features', 'ParallelDownloading:request_count/4');
// Blocks WebRTC from revealing this machine's local network IP to any site (video calls, etc.),
// which otherwise leaks even through a proxy or on an untrusted network.
electron_1.app.commandLine.appendSwitch('force-webrtc-ip-handling-policy', 'disable_non_proxied_udp');
// Renamed from MyBrowser: keep the old data folder so history, pins and logins carry over.
const dataFolder = electron_1.app.getPath('userData');
electron_1.app.setName(APP_NAME);
(0, profiles_1.useProfile)(dataFolder);
// Two copies on one data folder lock each other out of the cache and storage; the second one just shows the first.
if (!electron_1.app.requestSingleInstanceLock())
    electron_1.app.exit(0);
electron_1.app.on('second-instance', () => {
    if (!electron_1.app.isReady() || (0, profile_picker_1.focusPicker)())
        return;
    const w = focusedWindow() ?? createWindow();
    if (w.win.isMinimized())
        w.win.restore();
    w.win.show();
    electron_1.app.focus({ steal: true }); // asked for from another profile's window
});
// Some sites (WhatsApp Web) refuse browser names they do not know, so present as the Chrome engine this is.
electron_1.app.userAgentFallback = electron_1.app.userAgentFallback.replace(new RegExp(` (${APP_NAME}|Electron)/\\S+`, 'g'), '');
const webPreferences = {
    nodeIntegration: false,
    contextIsolation: true,
    sandbox: true,
    webSecurity: true,
    allowRunningInsecureContent: false,
};
const windows = [];
(0, wa_privacy_1.listenWaPrivacy)(() => {
    for (const win of windows)
        broadcast(win);
});
// Where the private repo's releases are served (worker/index.js); set as "updateUrl" in package.json.
const updateUrl = () => {
    try {
        return String(JSON.parse(fs.readFileSync(path.join(electron_1.app.getAppPath(), 'package.json'), 'utf8')).updateUrl || '').replace(/\/+$/, '');
    }
    catch {
        return '';
    }
};
let update = null;
// A git checkout can also tell what changed; without git only the version number is known.
// Offline or any failure just means no alert.
async function checkVersion() {
    try {
        let found = null;
        if (fs.existsSync(path.join(electron_1.app.getAppPath(), '.git')))
            found = await (0, updates_1.gitUpdate)(electron_1.app.getAppPath());
        else if (updateUrl()) {
            const res = await electron_1.net.fetch(`${updateUrl()}/version`, { signal: AbortSignal.timeout(10000) });
            const version = res.ok ? (await res.json()).version : null;
            if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version))
                return;
            if ((0, version_1.isNewer)(version, electron_1.app.getVersion()))
                found = { version, features: [], fixes: [], other: [] };
        }
        else
            return;
        update = found;
        for (const w of windows)
            broadcast(w);
    }
    catch { }
}
let nextId = 1;
let nextGroupId = 1;
let incognitoCount = 0;
const focusedWindow = () => windows.find((w) => w.win === electron_1.BrowserWindow.getFocusedWindow()) ?? windows[0];
function layout(w) {
    if (w.win.isDestroyed())
        return;
    const { win, chrome, activeTab, dropdownHeight } = w;
    const { width, height: full } = win.getContentBounds();
    const top = w.pageFullscreen ? 0 : w.reveal;
    const height = full - top;
    // The chrome view grows over the page while the address dropdown or history panel is open.
    chrome.setBounds({ x: 0, y: top, width, height: Math.min(height, Math.max(CHROME_HEIGHT, dropdownHeight)) });
    chrome.setVisible(!w.pageFullscreen);
    if (activeTab && w.pageFullscreen) {
        for (const tab of w.pair ?? [])
            if (tab !== activeTab)
                tab.view.setVisible(false);
        activeTab.view.setVisible(true);
        activeTab.view.setBounds({ x: 0, y: 0, width, height: full });
    }
    else if (activeTab) {
        // Hidden under the full-height history panel, so its glass shows the desktop blur and not the page.
        const shown = dropdownHeight < height;
        const body = { y: top + CHROME_HEIGHT, height: Math.max(0, height - CHROME_HEIGHT) };
        if (w.pair) {
            // The window's glass shows through the one pixel between the two pages.
            const half = Math.floor(width / 2);
            w.pair.forEach((tab, side) => {
                tab.view.setVisible(shown);
                tab.view.setBounds({ x: side ? half + 1 : 0, ...body, width: side ? width - half - 1 : half - 1 });
            });
        }
        else {
            activeTab.view.setVisible(shown);
            activeTab.view.setBounds({ x: 0, ...body, width });
        }
    }
}
const hostOf = (url) => (/^https?:/.test(url) && URL.canParse(url) ? new URL(url).host : '');
const unreadOf = (tab) => (hostOf(tab.url) ? (0, url_1.unreadCount)(tab.title) : 0);
// Unread messages per site; two tabs of the same site count once.
function unreadByHost(tabs) {
    const counts = new Map();
    for (const tab of tabs) {
        const host = hostOf(tab.url);
        if (unreadOf(tab))
            counts.set(host, Math.max(counts.get(host) ?? 0, unreadOf(tab)));
    }
    return counts;
}
const zoomOf = (tab) => (tab.settings ? 100 : (0, zoom_1.shownZoom)(tab.view.webContents.getZoomFactor(), tab.pinch));
function updateDockBadge() {
    const total = [...unreadByHost(windows.flatMap((w) => w.tabs)).values()].reduce((sum, n) => sum + n, 0);
    electron_1.app.dock?.setBadge(total ? String(total) : '');
}
function snapshot({ tabs, groups, activeTab, pair }) {
    const unread = unreadByHost(tabs);
    return {
        isActivePinned: activeTab ? store_1.store.isPinned(activeTab.url) : false,
        tabs: tabs.map((t) => ({ id: t.id, groupId: t.groupId, pinned: t.pinned, title: t.settings ? 'Settings' : t.title, url: (0, url_1.displayUrl)(t.url), favicon: t.favicon, loading: t.loading, sleeping: t.sleeping, unread: unreadOf(t), muted: t.view.webContents.isAudioMuted(), audible: t.view.webContents.isCurrentlyAudible(), split: pair?.includes(t) ?? false })),
        favorites: store_1.store.pinned().map((site) => ({
            url: site.url,
            title: (0, url_1.withoutUnread)(site.title),
            favicon: site.favicon ?? tabs.find((t) => hostOf(t.url) === hostOf(site.url))?.favicon ?? null,
            unread: unread.get(hostOf(site.url)) ?? 0,
            bar: site.bar,
        })),
        barLimit: store_1.BAR_LIMIT,
        groups,
        appearance: store_1.store.appearance(),
        adblock: store_1.store.adblock(),
        lyrics: store_1.store.lyrics(),
        waBlurChat: store_1.store.waBlurChat(),
        waBlurProfile: store_1.store.waBlurProfile(),
        waShowNames: store_1.store.waShowNames(),
        miniIsland: store_1.store.miniIsland(),
        miniGlass: store_1.store.miniGlass(),
        miniAuto: store_1.store.miniAuto(),
        media: tabs.some((t) => t.media && !t.sleeping),
        update,
        // Marked only once there is more than one to tell apart.
        profile: (0, profiles_1.listProfiles)().length > 1 ? (0, profiles_1.currentProfile)() : null,
        activeId: activeTab ? activeTab.id : null,
        split: pair !== null,
        zoom: activeTab ? zoomOf(activeTab) : 100,
        isActiveSettings: activeTab?.settings ?? false,
        canGoBack: activeTab ? activeTab.view.webContents.navigationHistory.canGoBack() : false,
        canGoForward: activeTab ? activeTab.view.webContents.navigationHistory.canGoForward() : false,
    };
}
function broadcast(w) {
    if (!w.win.isDestroyed() && !w.chrome.webContents.isDestroyed())
        w.chrome.webContents.send('state', snapshot(w));
    updateDockBadge();
}
// Incognito and extra profiles say so in the window title.
const windowTitle = (incognito) => [APP_NAME, (0, profiles_1.currentProfile)().id && `(${(0, profiles_1.currentProfile)().name})`, incognito && '(Incognito)'].filter(Boolean).join(' ');
function showProfiles() {
    for (const w of windows) {
        if (w.win.isDestroyed())
            continue;
        w.win.setTitle(windowTitle(w.incognito));
        broadcast(w);
    }
}
async function deleteProfile(w, id) {
    const reason = (0, profiles_1.whyKeep)(id);
    if (reason)
        return reason;
    const name = (0, profiles_1.listProfiles)().find((p) => p.id === id)?.name;
    // Cancel is the default, so pressing Return or Escape deletes nothing.
    const { response } = await electron_1.dialog.showMessageBox(w.win, { type: 'warning', message: `Delete the profile "${name}"?`, detail: 'Its logins, history, favorites and settings are removed. This cannot be undone.', buttons: ['Cancel', 'Delete'], defaultId: 0, cancelId: 0 });
    if (response !== 1)
        return '';
    const error = (0, profiles_1.removeProfile)(id);
    if (error)
        await electron_1.dialog.showMessageBox(w.win, { type: 'error', message: error });
    showProfiles();
    return error;
}
// Back to one page. The active tab stays; the other one is only taken off the window, it keeps its page.
function endSplit(w) {
    if (!w.pair)
        return;
    for (const tab of w.pair)
        if (tab !== w.activeTab)
            w.win.contentView.removeChildView(tab.view);
    w.pair = null;
}
function startSplit(w, left, right, active) {
    for (const tab of [left, right]) {
        if (tab.sleeping)
            wake(tab);
        if (tab !== active)
            w.win.contentView.addChildView(tab.view);
    }
    w.pair = [left, right];
    w.activeTab = active;
    w.pageFullscreen = false;
    w.win.contentView.addChildView(w.chrome); // keep the chrome on top so the dropdown is not hidden
    layout(w);
    broadcast(w);
}
// Shows another tab beside this one: the given tab, or else the next one (a new tab when there is no other).
function toggleSplit(w, id) {
    const current = w.activeTab;
    if (!current)
        return;
    if (w.pair) {
        endSplit(w);
        layout(w);
        broadcast(w);
        return;
    }
    if (current.settings)
        return; // the settings panel belongs to the chrome, not to a page
    const at = w.tabs.indexOf(current);
    let partner = w.tabs.find((t) => t.id === id) ?? [...w.tabs.slice(at + 1), ...w.tabs.slice(0, at)].find((t) => !t.settings);
    if (partner === current || partner?.settings)
        return;
    if (!partner) {
        createTab(w, url_1.HOME_URL); // takes the active place; the page that was there goes to the left
        partner = w.activeTab ?? undefined;
        if (!partner || partner === current)
            return; // the tab limit
        startSplit(w, current, partner, partner);
        return;
    }
    current.lastActive = partner.lastActive = Date.now();
    startSplit(w, current, partner, current);
}
function activate(w, tab) {
    if (w.activeTab === tab)
        return;
    // Moving between the two pages of a split view changes which one the address bar follows, nothing else.
    if (w.pair?.includes(tab) && w.activeTab && w.pair.includes(w.activeTab)) {
        w.activeTab.lastActive = Date.now();
        w.activeTab = tab;
        broadcast(w);
        if (!tab.settings)
            tab.view.webContents.focus();
        return;
    }
    endSplit(w);
    if (w.activeTab) {
        w.activeTab.lastActive = Date.now();
        w.win.contentView.removeChildView(w.activeTab.view);
    }
    if (tab.sleeping)
        wake(tab);
    w.pageFullscreen = false;
    w.activeTab = tab;
    w.win.contentView.addChildView(tab.view);
    w.win.contentView.addChildView(w.chrome); // keep the chrome on top so the dropdown is not hidden
    layout(w);
    broadcast(w);
    // Only an empty tab wants the address bar; on a loaded page the selection would just get in the way.
    if (tab.settings)
        w.chrome.webContents.focus(); // the panel is part of the chrome
    else if (tab.url === url_1.BLANK_URL || tab.url === url_1.HOME_URL)
        focusAddress(w);
    else
        tab.view.webContents.focus();
}
const SLEEP_AFTER_MS = 10 * 60 * 1000;
const SHORT_SLEEP_AFTER_MS = 60 * 1000; // while memory is short, a tab left for a minute may sleep
// Frees all of a background page's memory by ending its renderer process. The tab keeps its history,
// and wake() reloads the page in a new process. Returns whether it went to sleep.
function sleepTab(w, tab, after = SLEEP_AFTER_MS) {
    const wc = tab.view.webContents;
    const idle = Date.now() - tab.lastActive > after;
    const keep = tab === w.activeTab || w.pair?.includes(tab) || tab.sleeping || tab.loading || !idle || wc.isCurrentlyAudible() || wc.isDevToolsOpened() || (0, mini_player_1.inMiniPlayer)(wc) || !/^https?:/.test(tab.url);
    // Chat and mail stay awake, or new messages would stop showing up.
    if (keep || (0, permissions_1.allowsNotifications)(wc.session, tab.url) || unreadOf(tab) || hostOf(tab.url) === 'web.whatsapp.com')
        return false;
    // A process shared with another page (such as a popup it opened) would take that page down too.
    const pid = wc.getOSProcessId();
    if (pid && electron_1.webContents.getAllWebContents().some((o) => o !== wc && !o.isDestroyed() && o.getOSProcessId() === pid))
        return false;
    tab.sleeping = true;
    if (pid)
        wc.forcefullyCrashRenderer();
    broadcast(w);
    return true;
}
// A tab with a player stays awake while it plays, also when nothing is heard just then: muted in the page,
// a quiet part, or between two songs. The idle time starts again from when it was last seen playing.
async function sleepUnlessPlaying(w, tab, after) {
    if (tab.media && !tab.sleeping && (await mediaOf(tab))?.playing) {
        tab.lastActive = Date.now();
        return false;
    }
    return windows.includes(w) && w.tabs.includes(tab) && sleepTab(w, tab, after); // either may have closed meanwhile
}
function wake(tab) {
    tab.sleeping = false;
    tab.loading = false; // an event ignored while asleep must not leave the spinner on
    tab.view.webContents.reload(); // in a new process, at the same place in the tab's history
}
// Memory is short when this app holds over a quarter of the RAM, or (Windows, where "free" means
// available) the system has under a tenth left. Both in KB.
function memoryShort() {
    const { total, free } = process.getSystemMemoryInfo();
    const used = electron_1.app.getAppMetrics().reduce((sum, p) => sum + (p.memory.privateBytes ?? p.memory.workingSetSize), 0);
    return used > total / 4 || (IS_WINDOWS && free < total / 10);
}
// Puts the longest unused background tabs to sleep, a few per check, so the next check sees what that freed.
async function relieveMemory() {
    if (!memoryShort())
        return;
    const all = windows.flatMap((w) => w.tabs.map((tab) => ({ w, tab }))).sort((a, b) => a.tab.lastActive - b.tab.lastActive);
    let slept = 0;
    for (const { w, tab } of all)
        if (slept < 3 && (await sleepUnlessPlaying(w, tab, SHORT_SLEEP_AFTER_MS)))
            slept++;
}
// What each tab and part of the app uses, for comparing with other browsers. Private memory where the
// system reports it (Windows), as Task Manager shows; elsewhere the working set, which counts shared pages too.
function memoryReport(w) {
    const metrics = electron_1.app.getAppMetrics();
    const size = (p) => p.memory.privateBytes ?? p.memory.workingSetSize;
    const mb = (kb) => `${Math.round(kb / 1024)} MB`;
    const byPid = new Map(metrics.map((p) => [p.pid, p]));
    const counted = new Set();
    const tabs = windows.flatMap((o) => o.tabs).map((tab) => {
        const pid = tab.view.webContents.getOSProcessId();
        const shared = counted.has(pid);
        counted.add(pid);
        const process_ = tab.sleeping || shared ? undefined : byPid.get(pid);
        const kb = process_ ? size(process_) : 0;
        const title = tab.title.length > 48 ? `${tab.title.slice(0, 47)}…` : tab.title;
        return { kb, line: `${title}: ${tab.sleeping ? 'asleep' : shared ? 'shares a process with another tab' : mb(kb)}` };
    });
    const bars = windows.map((o) => o.chrome.webContents.getOSProcessId());
    bars.forEach((pid) => counted.add(pid));
    const sum = (list) => list.reduce((total, p) => total + size(p), 0);
    const rest = metrics.filter((p) => !counted.has(p.pid));
    const parts = [
        `App: ${mb(sum(rest.filter((p) => p.type === 'Browser')))}`,
        `Graphics and video (GPU): ${mb(sum(rest.filter((p) => p.type === 'GPU')))}`,
        `Tab bar: ${mb(sum(metrics.filter((p) => bars.includes(p.pid))))}`,
        `Network, audio and other services: ${mb(sum(rest.filter((p) => p.type === 'Utility')))}`,
        `Frames inside pages, popups and other: ${mb(sum(rest.filter((p) => !['Browser', 'GPU', 'Utility'].includes(p.type))))}`,
    ];
    const detail = [...tabs.sort((a, b) => b.kb - a.kb).map((t) => t.line), '', ...parts].join('\n');
    void electron_1.dialog.showMessageBox(w.win, { type: 'info', message: `${APP_NAME} is using ${mb(sum(metrics))}`, detail, buttons: ['OK'] });
}
// After switching tabs the keyboard goes to the address bar.
function focusAddress(w) {
    if (w.chrome.webContents.isDestroyed())
        return;
    w.chrome.webContents.focus();
    w.chrome.webContents.send('address:focus');
}
// A group disappears with its last tab.
function pruneGroups({ tabs, groups }) {
    for (let i = groups.length - 1; i >= 0; i--) {
        if (!tabs.some((t) => t.groupId === groups[i].id))
            groups.splice(i, 1);
    }
}
function setGroup(w, tab, groupId) {
    (0, groups_1.moveToGroup)(w.tabs, tab, groupId);
    const group = w.groups.find((g) => g.id === groupId);
    if (group)
        group.collapsed = false;
    pruneGroups(w);
    broadcast(w);
}
function newGroup(w, tab) {
    const id = nextGroupId++;
    w.groups.push({ id, name: '', color: groups_1.GROUP_COLORS[id % groups_1.GROUP_COLORS.length], icon: 'none', collapsed: false });
    setGroup(w, tab, id);
    w.chrome.webContents.focus();
    w.chrome.webContents.send('group:edit', id);
}
function setPinned(w, tab, pinned) {
    (0, groups_1.pinTab)(w.tabs, tab, pinned);
    pruneGroups(w);
    broadcast(w);
}
// A second tab with the same page, right after this one, in its group or among the pinned tabs.
function duplicateTab(w, tab) {
    const count = w.tabs.length;
    createTab(w, (0, url_1.displayUrl)(tab.url));
    const copy = w.activeTab;
    if (!copy || w.tabs.length === count)
        return; // the tab limit
    copy.pinned = tab.pinned;
    (0, groups_1.placeTab)(w.tabs, copy, tab, true);
    broadcast(w);
}
function dropTab(w, tab, drop) {
    const { tabs, groups } = w;
    if (drop.kind === 'end') {
        (0, groups_1.placeTab)(tabs, tab, null, false);
    }
    else if (drop.kind === 'group') {
        if (tab.pinned)
            return;
        if (groups.some((g) => g.id === drop.groupId))
            setGroup(w, tab, drop.groupId);
        return;
    }
    else {
        const target = findTab(w, drop.tabId);
        if (!target || target === tab)
            return;
        // Dropping onto the middle of a loose tab makes a new group out of the two.
        if (drop.kind === 'merge') {
            if (target.groupId !== null || target.pinned || tab.pinned)
                return;
            newGroup(w, target);
            if (target.groupId !== null)
                setGroup(w, tab, target.groupId);
            return;
        }
        (0, groups_1.placeTab)(tabs, tab, target, drop.kind === 'after');
    }
    pruneGroups(w);
    broadcast(w);
}
// Only the tab on screen can be captured, so its thumbnail is kept for after it goes to the background.
async function capture(w, tab) {
    if (w.activeTab !== tab || !tab.view.getVisible() || tab.url === url_1.BLANK_URL || (0, url_1.isAppUrl)(tab.url))
        return;
    try {
        const image = await tab.view.webContents.capturePage();
        if (!image.isEmpty())
            tab.preview = `data:image/jpeg;base64,${image.resize({ width: 512 }).toJPEG(70).toString('base64')}`;
    }
    catch (err) {
        console.error(`preview ${tab.url}: ${err.message}`);
    }
}
// Hovering any tab also refreshes the visible one, which is the one about to be left.
async function previewTab(w, id) {
    if (w.activeTab)
        await capture(w, w.activeTab);
    return findTab(w, id)?.preview ?? null;
}
// Closing several tabs at once leaves the pinned ones.
function closeMany(w, doomed) {
    for (const t of doomed)
        if (!t.pinned)
            closeTab(w, t.id);
}
function showTabMenu(w, tab) {
    const wc = tab.view.webContents;
    const others = w.groups.filter((g) => g.id !== tab.groupId);
    electron_1.Menu.buildFromTemplate([
        { label: 'Duplicate tab', enabled: !tab.settings, click: () => duplicateTab(w, tab) },
        { label: tab.pinned ? 'Unpin tab' : 'Pin tab', click: () => setPinned(w, tab, !tab.pinned) },
        { type: 'separator' },
        { label: 'Add tab to new group', visible: !tab.pinned, click: () => newGroup(w, tab) },
        {
            label: 'Add tab to group',
            visible: !tab.pinned && others.length > 0,
            submenu: others.map((g) => ({ label: g.name || `Unnamed (${g.color})`, click: () => setGroup(w, tab, g.id) })),
        },
        { label: 'Remove from group', visible: tab.groupId !== null, click: () => setGroup(w, tab, null) },
        { type: 'separator' },
        { label: wc.isAudioMuted() ? 'Unmute tab' : 'Mute tab', click: () => {
                wc.setAudioMuted(!wc.isAudioMuted());
                broadcast(w);
            } },
        { label: w.pair ? 'Close split view' : tab === w.activeTab ? 'Split view' : 'Show beside the current tab', enabled: !tab.settings && !w.activeTab?.settings, click: () => toggleSplit(w, tab === w.activeTab ? undefined : tab.id) },
        { type: 'separator' },
        { label: 'Close tab', click: () => closeTab(w, tab.id) },
        { label: 'Close other tabs', enabled: w.tabs.some((t) => t !== tab && !t.pinned), click: () => closeMany(w, w.tabs.filter((t) => t !== tab)) },
        { label: 'Close tabs to the right', enabled: w.tabs.slice(w.tabs.indexOf(tab) + 1).some((t) => !t.pinned), click: () => closeMany(w, w.tabs.slice(w.tabs.indexOf(tab) + 1)) },
        { label: 'Close all tabs', enabled: w.tabs.some((t) => !t.pinned), click: () => closeMany(w, [...w.tabs]) },
    ]).popup({ window: w.win });
}
function closeTab(w, id) {
    const { win, tabs } = w;
    const index = tabs.findIndex((t) => t.id === id);
    if (index === -1)
        return;
    const [tab] = tabs.splice(index, 1);
    if (w.pair?.includes(tab)) {
        endSplit(w); // the page left over fills the window
        layout(w);
    }
    if (w.activeTab === tab) {
        win.contentView.removeChildView(tab.view);
        w.activeTab = null;
    }
    const address = (0, url_1.displayUrl)(tab.url);
    if (/^https?:/.test(address) && w.closed.push(address) > 50)
        w.closed.shift(); // reopen-closed-tab keeps the newest 50
    const page = tab.view.webContents; // gone already when the page closed itself
    if (page && !page.isDestroyed())
        page.close();
    pruneGroups(w);
    if (tabs.length === 0) {
        createTab(w, url_1.HOME_URL);
        return;
    }
    // Closing the settings goes to the last tab, any other tab to its neighbor.
    if (!w.activeTab)
        activate(w, tabs[tab.settings ? tabs.length - 1 : Math.min(index, tabs.length - 1)]);
    broadcast(w);
}
const MAX_TABS = 50;
const warning = new WeakSet(); // one message at a time, even when many tabs are refused at once
function createTab(w, url, groupId = null, settings = false) {
    const { tabs } = w;
    if (tabs.length >= MAX_TABS) {
        if (!warning.has(w)) {
            warning.add(w);
            void electron_1.dialog.showMessageBox(w.win, { type: 'info', message: `Tab limit reached (${MAX_TABS})`, detail: 'Close a tab to open another.' }).then(() => warning.delete(w));
        }
        return undefined;
    }
    const view = new electron_1.WebContentsView({ webPreferences: { ...webPreferences, partition: w.partition, preload: PAGE_PRELOAD } });
    const tab = { id: nextId++, groupId: null, pinned: false, view, title: 'New Tab', url, favicon: null, loading: false, preview: null, sleeping: false, lastActive: Date.now(), media: false, pinch: 1, settings, moveTo: (to) => (w = to) };
    tabs.push(tab);
    (0, groups_1.moveToGroup)(tabs, tab, groupId);
    const wc = view.webContents;
    wc.on('preload-error', (_event, file, err) => console.error(`preload error ${file}: ${err.message}`));
    // A click on a page of the split view makes it the one the address bar and the shortcuts act on.
    wc.on('focus', () => {
        if (w.pair?.includes(tab) && w.activeTab !== tab)
            activate(w, tab);
    });
    // Only http, https, about:blank and our own pages may load, and websites cannot send you to our pages.
    const allowed = (target) => (0, url_1.isAllowedUrl)(target) && (!(0, url_1.isAppUrl)(target) || (0, url_1.isAppUrl)(wc.getURL()));
    const guard = (event, target) => {
        if (!allowed(target))
            event.preventDefault();
    };
    wc.on('will-navigate', (event, target) => {
        if ((0, url_1.isAppUrl)(target) && (0, app_pages_1.runPageAction)(wc, target))
            event.preventDefault();
        else if ((0, web_features_1.isExternal)(target)) {
            event.preventDefault();
            void (0, web_features_1.openExternal)(wc, target);
        }
        else
            guard(event, target);
    });
    // A redirect is never allowed into our pages, whatever page the tab is still showing.
    wc.on('will-redirect', (event, target) => {
        if (!(0, url_1.isAllowedUrl)(target) || (0, url_1.isAppUrl)(target))
            event.preventDefault();
    });
    // Popups open as new tabs, never as native windows. Disallowed URLs are dropped.
    wc.setWindowOpenHandler(({ url: target, disposition }) => {
        if ((0, web_features_1.isExternal)(target))
            void (0, web_features_1.openExternal)(wc, target);
        else if (allowed(target) && !(0, url_1.isAppUrl)(target)) {
            // A sized popup (typically a sign-in) needs a real window, so it can report back to its page.
            if (disposition === 'new-window') {
                return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, webPreferences: { ...webPreferences, partition: w.partition, preload: PAGE_PRELOAD } } };
            }
            createTab(w, target, tab.groupId); // stays in the opener's group
        }
        return { action: 'deny' };
    });
    wc.on('did-create-window', (popup) => setUpPopup(popup));
    wc.on('context-menu', (_event, params) => (0, web_features_1.showContextMenu)(wc, params, (url) => createTab(w, url, tab.groupId)));
    // Trackpad swipe for back and forward; the page preload follows the fingers and asks here.
    const canSwipe = (direction) => (direction === 'back' ? wc.navigationHistory.canGoBack() : wc.navigationHistory.canGoForward());
    wc.ipc.handle('swipe:can', (_event, direction) => canSwipe(direction));
    wc.ipc.on('swipe:go', (_event, direction) => {
        if (w.activeTab !== tab || !canSwipe(direction))
            return;
        if (direction === 'back')
            goBack(wc);
        else
            wc.navigationHistory.goForward();
    });
    wc.on('input-event', (_event, input) => {
        if (input.type === 'gestureScrollEnd' || input.type === 'gestureFlingStart')
            wc.send('swipe:end');
    });
    // Ctrl and a two-finger scroll or the mouse wheel. Not sent when the page used the wheel itself, as maps do.
    wc.on('zoom-changed', (_event, direction) => zoomTab(tab, direction));
    // A trackpad pinch magnifies the page by itself (see the page preload); this only follows it.
    wc.ipc.on('zoom:pinch', (_event, scale) => {
        const pinch = (0, zoom_1.parsePinch)(scale);
        if (pinch === tab.pinch)
            return;
        tab.pinch = pinch;
        showZoom(tab);
    });
    wc.on('did-navigate', () => (tab.pinch = 1)); // before onNav below tells the bar
    // Switching tabs also hides a page; only the tab still on screen means the browser itself went away.
    wc.ipc.on('page:visibility', (_event, hidden) => {
        if (w.win.isDestroyed())
            return; // a closing window hides its pages after it is gone
        (0, web_features_1.autoPictureInPicture)(wc, hidden === true && w.activeTab === tab);
        // Our own full-height panels hide the page's view too, but then the browser is still in sight. (A
        // minimized window has no height, so layout() takes any panel for a full-height one.) Only the island also
        // comes when the browser is just covered; the window style waits for a minimize.
        const covered = IS_MAC && store_1.store.miniIsland() && tab.view.getVisible();
        if (w.activeTab === tab)
            void autoMiniPlayer(w, (hidden === true && (w.win.isMinimized() || covered)) || inBackground());
    });
    wc.ipc.on('pip:back', () => showTab(tab));
    wc.on('found-in-page', (_event, result) => {
        if (w.activeTab === tab)
            w.chrome.webContents.send('find:result', result.activeMatchOrdinal, result.matches);
    });
    wc.on('enter-html-full-screen', () => {
        w.pageFullscreen = true;
        layout(w);
    });
    wc.on('leave-html-full-screen', () => {
        w.pageFullscreen = false;
        layout(w);
    });
    wc.on('render-process-gone', (_event, details) => {
        if (details.reason !== 'clean-exit' && !tab.sleeping)
            load(wc, (0, url_1.loadErrorUrl)(tab.url, 0, 'PAGE_CRASHED')); // sleeping ends it on purpose
    });
    wc.on('page-title-updated', (event, title) => {
        event.preventDefault();
        if (tab.sleeping)
            return;
        tab.title = title;
        if (!w.incognito)
            (0, history_1.retitle)(tab.url, title);
        broadcast(w);
    });
    // The speaker icon on the tab, and the media control center.
    wc.on('audio-state-changed', () => {
        tab.lastActive = Date.now(); // sound that has just stopped does not leave an idle tab
        if (wc.isCurrentlyAudible())
            tab.media = true;
        broadcast(w);
    });
    wc.on('did-navigate', () => (tab.media = false)); // a new page; in-page navigation keeps the player
    wc.once('destroyed', () => {
        // A page that closes itself (window.close(), as ad redirects do) takes its tab along.
        if (!w.win.isDestroyed() && w.tabs.includes(tab))
            closeTab(w, tab.id);
    });
    wc.on('page-favicon-updated', (_event, favicons) => {
        if (tab.sleeping)
            return;
        tab.favicon = favicons[0] ?? null;
        if (tab.favicon && !w.incognito)
            (0, history_1.setFavicon)(tab.url, tab.favicon);
        broadcast(w);
    });
    const onNav = () => {
        if (tab.sleeping)
            return;
        tab.url = wc.getURL() || url_1.BLANK_URL;
        if (tab.url !== url_1.HOME_URL)
            tab.settings = false;
        tab.preview = null; // it showed the previous page
        if (!w.incognito)
            (0, history_1.recordVisit)(tab.url, wc.getTitle() || tab.url);
        broadcast(w);
    };
    wc.on('did-navigate', onNav);
    wc.on('did-navigate-in-page', (_event, _url, isMainFrame) => {
        if (isMainFrame)
            onNav();
    });
    // The spinner reflects this tab's own top-level navigation only. "did-start-loading" instead
    // reflects the whole frame tree (every iframe, and a page's own background fetches, a kept-open
    // WebSocket among them on some sites) and can restart long after the page itself finished
    // loading, which used to leave the spinner turning with nowhere to stop.
    let loadWatchdog;
    const stopSpinner = () => {
        clearTimeout(loadWatchdog);
        if (tab.sleeping || !tab.loading)
            return;
        tab.loading = false;
        broadcast(w);
    };
    wc.on('did-start-navigation', (details) => {
        if (tab.sleeping || !details.isMainFrame || details.isSameDocument)
            return;
        tab.loading = true;
        broadcast(w);
        // Whatever this page's own connections do afterwards, the spinner itself waits no longer than this.
        clearTimeout(loadWatchdog);
        loadWatchdog = setTimeout(stopSpinner, 20000);
    });
    wc.on('did-finish-load', stopSpinner);
    wc.on('did-stop-loading', () => {
        stopSpinner();
        if (tab.sleeping)
            return;
        setTimeout(() => {
            if (!wc.isDestroyed())
                void capture(w, tab);
        }, 500); // give the page a moment to paint
    });
    wc.on('did-fail-load', (_event, code, description, validatedUrl, isMainFrame) => {
        // -3 is ERR_ABORTED, raised on every user cancel or redirect; not an error to show.
        if (code === -3 || !isMainFrame || (0, url_1.isAppUrl)(validatedUrl))
            return;
        console.error(`load failed ${validatedUrl}: ${code} ${description}`);
        // Show our own page instead of a blank one; -200..-299 are Chromium's certificate errors.
        load(wc, code <= -200 && code >= -299 ? (0, url_1.certErrorUrl)(validatedUrl, code) : (0, url_1.loadErrorUrl)(validatedUrl, code, description));
    });
    // A loading home page takes the keyboard; hand it back so a new tab is ready for typing.
    if (url === url_1.HOME_URL) {
        wc.once('did-finish-load', () => {
            if (w.activeTab === tab && !w.chrome.webContents.isDestroyed())
                w.chrome.webContents.focus();
        });
    }
    activate(w, tab);
    if (url !== url_1.BLANK_URL)
        load(wc, url);
    else
        broadcast(w);
    return tab;
}
// Takes a tab with its page, its history and whatever is playing into another window of the same session, in
// front. It leaves its group behind; the window it came from closes when it was its last tab.
function moveTab(from, tab, to) {
    const index = from.tabs.indexOf(tab);
    if (from === to || index === -1 || from.partition !== to.partition || to.tabs.length >= MAX_TABS)
        return false;
    if (from.pair?.includes(tab))
        endSplit(from);
    if (from.activeTab === tab) {
        from.win.contentView.removeChildView(tab.view);
        from.activeTab = null;
    }
    from.tabs.splice(index, 1);
    pruneGroups(from);
    // The window a drag started in holds the pointer, so it stays until the drag ends, out of sight.
    if (from.tabs.length === 0 && tabDrag?.source === from) {
        from.win.setOpacity(0);
        from.win.setIgnoreMouseEvents(true);
    }
    else if (from.tabs.length === 0)
        from.win.close();
    else {
        if (!from.activeTab)
            activate(from, from.tabs[Math.min(index, from.tabs.length - 1)]);
        layout(from);
        broadcast(from);
    }
    const pinned = tab.pinned;
    tab.pinned = false;
    tab.groupId = null;
    to.tabs.push(tab);
    (0, groups_1.pinTab)(to.tabs, tab, pinned);
    tab.moveTo(to);
    activate(to, tab);
    return true;
}
let tabDrag = null;
let raiseCount = 0;
const STRIP_HEIGHT = 40;
function shown(o) {
    return !o.win.isDestroyed() && o.win.isVisible() && !o.win.isMinimized() && o.tabs.length > 0;
}
// On the window, or only on its tab strip.
function inside(o, point, strip = false) {
    const box = o.win.getContentBounds();
    const height = strip ? STRIP_HEIGHT : box.height;
    return shown(o) && point.x >= box.x && point.x < box.x + box.width && point.y >= box.y && point.y < box.y + height;
}
// A window coming out with a dragged tab shows at once, under the pointer.
function showTorn(win, keyboard) {
    if (keyboard)
        win.show();
    else
        win.showInactive(); // the window the drag started in keeps the pointer
}
// Pulling a tab out must not wait for a new window to load its chrome, so one is made ready out of sight as the drag
// starts. It is not one of `windows` until it gets the tab; unused, it goes when the drag ends.
let spare = null;
function prepareSpare(from) {
    if (spare && !spare.w.win.isDestroyed() && spare.w.partition === from.partition)
        return;
    dropSpare();
    const { x, y, width, height } = from.win.getNormalBounds();
    spare = { w: createWindow(from.incognito, [], { from, bounds: { x, y, width, height }, spare: true }), ready: false };
}
function dropSpare() {
    if (spare && !spare.w.win.isDestroyed())
        spare.w.win.destroy();
    spare = null;
}
function takeSpare(from, tab, x, y, size) {
    const taken = spare;
    spare = null;
    if (!taken || taken.w.win.isDestroyed() || taken.w.partition !== from.partition)
        return null;
    windows.push(taken.w);
    taken.w.raised = ++raiseCount;
    place(taken.w.win, x, y, size);
    moveTab(from, tab, taken.w);
    if (taken.ready)
        showTorn(taken.w.win, false); // else it shows once its chrome has loaded
    return taken.w;
}
// Windows: moved onto a screen of another scale, a window takes that scale and comes out with another size; it is
// given its size back, also a moment later for a change of scale Windows reports late.
function place(win, x, y, size) {
    win.setBounds({ x, y, ...size });
    const [width, height] = win.getSize();
    if (width !== size.width || height !== size.height)
        win.setBounds({ x, y, ...size });
}
function keepSize(win, size) {
    setTimeout(() => {
        if (win.isDestroyed() || win.isMaximized() || win.isFullScreen())
            return;
        const [width, height] = win.getSize();
        if (width !== size.width || height !== size.height)
            win.setSize(size.width, size.height);
    }, 200);
}
function moveTabDrag(drag, point) {
    const { tab } = drag;
    if (!windows.includes(drag.holder) || !drag.holder.tabs.includes(tab))
        return void endTabDrag(point); // closed meanwhile
    const from = drag.holder;
    // Windows may overlap. The one that has the tab is in front, so it keeps the tab while the pointer is anywhere on
    // it; off it, only the strip of the window on top under the pointer takes it, never one hidden behind another. A
    // window following the pointer is always under it, so it does not count.
    const own = !drag.following && inside(from, point);
    const top = own ? from : windows.filter((o) => o !== from && inside(o, point)).sort((p, q) => q.raised - p.raised)[0];
    if (top && top !== from && !tab.settings && top.partition === from.partition && inside(top, point, true)) {
        if (!drag.following)
            from.chrome.webContents.send('tab:drag', { phase: 'out', id: tab.id });
        if (moveTab(from, tab, top)) {
            top.win.moveTop();
            top.raised = ++raiseCount;
            drag.holder = top;
            drag.following = false;
        }
    }
    if (drag.holder !== from || own || tab.settings) {
        const box = drag.holder.win.getContentBounds();
        drag.holder.chrome.webContents.send('tab:drag', { phase: 'over', id: tab.id, x: point.x - box.x, y: point.y - box.y });
        return;
    }
    if (!drag.following) {
        from.chrome.webContents.send('tab:drag', { phase: 'out', id: tab.id });
        drag.following = true;
        // Where the tab strip of the new window goes: under the pointer, a little in from its left edge.
        drag.grab = { x: 120, y: 20 };
        const { width, height } = from.win.getNormalBounds();
        drag.size = { width, height };
        if (from.tabs.length > 1) {
            const held = takeSpare(from, tab, point.x - drag.grab.x, point.y - drag.grab.y, drag.size);
            if (held) {
                drag.holder = held;
                return;
            }
            const bounds = { x: point.x - drag.grab.x, y: point.y - drag.grab.y, ...drag.size };
            drag.holder = createWindow(from.incognito, [], { from, tab, bounds, dragged: true });
            return;
        }
        if (from.win.isMaximized())
            from.win.unmaximize();
        else {
            const [x, y] = from.win.getPosition();
            drag.grab = { x: point.x - x, y: point.y - y };
        }
    }
    place(drag.holder.win, point.x - drag.grab.x, point.y - drag.grab.y, drag.size);
}
function endTabDrag(point) {
    const drag = tabDrag;
    if (!drag)
        return;
    tabDrag = null;
    dropSpare();
    const { holder, source } = drag;
    if (windows.includes(holder) && !holder.win.isDestroyed()) {
        if (!drag.following)
            holder.chrome.webContents.send('tab:drag', { phase: 'end', id: drag.tab.id });
        else
            place(holder.win, point.x - drag.grab.x, point.y - drag.grab.y, drag.size);
        if (holder.win.isVisible())
            holder.win.focus(); // a new window not shown yet gets the keyboard when it is
        if (drag.following)
            keepSize(holder.win, drag.size);
    }
    if (source.tabs.length === 0 && !source.win.isDestroyed())
        source.win.close();
}
function openMini(w, tab, auto) {
    const player = {
        state: () => mediaOf(tab),
        command: (command, value) => mediaCommand(tab, command, value),
        showTab: () => showTab(tab),
        closed: () => (w.held ||= w.away),
    };
    (0, mini_player_1.openMiniPlayer)(w.win, tab.view.webContents, player, auto);
}
// Another app is in front. macOS says so for the whole app. Windows only says that a window lost the keyboard,
// which a dialog of the window's own (a file picker, an alert, a question) also takes; such a dialog disables the
// window it belongs to while it is open. The mini player having the keyboard counts as in the background.
let appActive = true; // macOS
const inBackground = () => IS_MAC ? !appActive : !windows.some((o) => !o.win.isDestroyed() && (o.win.isFocused() || !o.win.isEnabled()));
// While the browser is minimized, in the background behind another app (or covered, for the island), a song playing
// gets the mini player, also from behind another tab; Settings decide which of those (store.miniAuto). A video is
// left to picture-in-picture, and WhatsApp's voice notes and message sounds are not songs.
let autoTurn = 0; // a newer call (a minimize also blurs) takes over from one still asking
async function autoMiniPlayer(w, away) {
    const turn = ++autoTurn;
    w.away = away;
    if (!away) {
        w.held = false;
        return (0, mini_player_1.closeAutoMiniPlayer)(w.win);
    }
    if (w.held)
        return;
    const when = store_1.store.miniAuto();
    if (when === 'never' || (when === 'minimize' && !w.win.isMinimized() && !(IS_MAC && store_1.store.miniIsland())))
        return;
    // Asked a few times: a busy page may not answer at once, and between two songs nothing plays for a moment.
    for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt)
            await new Promise((resolve) => setTimeout(resolve, 700));
        // The tab in front first, as it is likely what was being listened to.
        for (const tab of w.tabs.filter((t) => t.media && !t.sleeping && hostOf(t.url) !== 'web.whatsapp.com').sort((a, b) => Number(b === w.activeTab) - Number(a === w.activeTab))) {
            const media = await mediaOf(tab).catch(() => null);
            if (turn !== autoTurn || !w.away || w.win.isDestroyed() || (0, mini_player_1.hasMiniPlayer)())
                return; // back already, or one is open
            if (media?.playing && !media.canPip && w.tabs.includes(tab))
                return openMini(w, tab, true);
        }
        if (!w.away)
            return;
    }
}
// From anywhere, also from another app in front: opens the mini player for what is playing (a song before a
// video; else what played last), or closes it.
const MINI_KEY = 'CommandOrControl+Alt+P'; // P for player. Ctrl+Alt+M was taken on a test machine; Ctrl+Shift+M mutes Teams and Discord
async function toggleMiniPlayer() {
    if ((0, mini_player_1.hasMiniPlayer)())
        return (0, mini_player_1.closeMiniPlayer)();
    const found = await Promise.all(windows.flatMap((w) => w.tabs.filter((t) => t.media && !t.sleeping).map(async (tab) => ({ w, tab, media: await mediaOf(tab).catch(() => null) }))));
    const rank = ({ media }) => (media?.playing ? 2 : 0) + (media && !media.canPip ? 1 : 0);
    const best = found.filter((f) => f.media).sort((a, b) => rank(b) - rank(a) || b.tab.lastActive - a.tab.lastActive)[0];
    if (best && !(0, mini_player_1.hasMiniPlayer)() && best.w.tabs.includes(best.tab))
        openMini(best.w, best.tab, false);
}
// macOS: another app came to the front, or this one back (the window's 'focus' below closes the player then).
let lastFocused = null;
electron_1.app.on('did-resign-active', () => {
    appActive = false;
    if (lastFocused && windows.includes(lastFocused))
        void autoMiniPlayer(lastFocused, true);
});
electron_1.app.on('did-become-active', () => (appActive = true));
// Brings the browser back to this tab, from picture-in-picture or the mini player.
function showTab(tab) {
    const w = windows.find((o) => o.tabs.includes(tab)); // it may have been dragged to another window since
    if (!w)
        return;
    if (w.win.isMinimized())
        w.win.restore();
    w.win.show();
    electron_1.app.focus({ steal: true });
    activate(w, tab);
    tab.view.webContents.focus(); // so Space and the other video keys go to the page right away
}
// A popup has no address bar, so its title always starts with the site it is really on.
function setUpPopup(popup) {
    const wc = popup.webContents;
    const guard = (event, target) => {
        if (!(0, url_1.isAllowedUrl)(target) || (0, url_1.isAppUrl)(target))
            event.preventDefault();
    };
    wc.on('will-navigate', guard);
    wc.on('will-redirect', guard);
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-prevent-unload', (event) => event.preventDefault()); // a popup's beforeunload must not keep it from closing
    const retitle = () => {
        if (!popup.isDestroyed())
            popup.setTitle(`${URL.canParse(wc.getURL()) ? new URL(wc.getURL()).host : ''} — ${wc.getTitle()}`);
    };
    popup.on('page-title-updated', (event) => {
        event.preventDefault();
        retitle();
    });
    wc.on('did-navigate', retitle);
}
function stopFind(w) {
    w.finding = false;
    w.activeTab?.view.webContents.stopFindInPage('clearSelection');
}
// Reloading an error page retries the address that failed.
function reload(wc) {
    const url = wc.getURL();
    if ((0, url_1.displayUrl)(url) !== url)
        load(wc, (0, url_1.displayUrl)(url));
    else
        wc.reload();
}
// From an error page, step over every entry of the failed address, or "back" would only fail again.
function goBack(wc) {
    const history = wc.navigationHistory;
    const failed = (0, url_1.displayUrl)(wc.getURL());
    let index = history.getActiveIndex() - 1;
    if (failed !== wc.getURL()) {
        while (index >= 0 && (0, url_1.displayUrl)(history.getEntryAtIndex(index).url) === failed)
            index--;
    }
    if (index >= 0)
        history.goToIndex(index);
}
function load(wc, url) {
    // loadURL rejects on aborted loads (e.g. a redirect replaced it); that is not a failure to surface.
    wc.loadURL(url).catch((err) => console.error(`loadURL ${url}: ${err.message}`));
}
// Only a window's own chrome UI may send commands for it. Messages from web content are rejected.
const windowOf = (sender) => windows.find((w) => !w.chrome.webContents.isDestroyed() && w.chrome.webContents === sender);
function onCommand(channel, handler) {
    electron_1.ipcMain.on(channel, (event, ...args) => {
        const w = windowOf(event.sender);
        if (w)
            handler(w, ...args);
    });
}
function onQuery(channel, handler) {
    electron_1.ipcMain.handle(channel, (event, arg) => {
        const w = windowOf(event.sender);
        if (!w || typeof arg !== 'string')
            throw new Error(`rejected ${channel}`);
        return handler(w, arg);
    });
}
// The active tab's site. Taken from the tab itself, never from what the UI says.
function siteInfo(w) {
    const tab = w.activeTab;
    const url = tab ? (0, url_1.displayUrl)(tab.url) : '';
    if (!tab || !/^https?:/.test(url) || !URL.canParse(url))
        return null;
    const ses = tab.view.webContents.session;
    const { origin, host, protocol } = new URL(url);
    return {
        origin,
        host,
        secure: protocol === 'https:',
        acceptedCertificate: protocol === 'https:' && (0, app_pages_1.hasAcceptedCertificate)(ses, host),
        permissions: (0, permissions_2.secureOrigin)(url) ? (0, permissions_1.sitePermissions)(ses, origin) : null,
    };
}
// Changes apply only while the tab is still on the site the user was looking at.
function onSite(w, origin, change) {
    const site = siteInfo(w);
    if (site && site.origin === origin && w.activeTab)
        change(w.activeTab.view.webContents.session, site);
}
// Asks Google for completions. Sent without cookies; a failure just means no suggestions.
async function fetchSuggestions(input) {
    const query = (0, suggest_1.suggestQuery)(input);
    if (!query)
        return [];
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&ie=utf-8&oe=utf-8&q=${encodeURIComponent(query)}`;
    try {
        const response = await electron_1.net.fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(2000) });
        return response.ok ? (0, suggest_1.parseSuggestions)(await response.json()) : [];
    }
    catch (err) {
        console.error(`suggest: ${err.message}`);
        return [];
    }
}
function findTab(w, id) {
    return typeof id === 'number' ? w.tabs.find((t) => t.id === id) : undefined;
}
// A QR code of the page on screen, made here so the address is not sent anywhere. The image is null
// when the address is too long for one.
// The tab's player as its page describes it now, or null if it has none or does not answer.
async function mediaOf(tab) {
    // The main frame directly: webContents.executeJavaScript waits for loading to finish, which a
    // single-page app like Spotify can put off for long, and the panel only opens once all answered.
    const ask = tab.view.webContents.mainFrame.executeJavaScript(`window[Symbol.for('ambaser.media')]?.('state', 0) ?? null`);
    const raw = await Promise.race([ask, new Promise((resolve) => setTimeout(resolve, 1000, null))]).catch(() => null);
    const media = (0, media_1.parseMedia)(raw);
    return media && { ...media, tabId: tab.id, host: hostOf(tab.url), favicon: tab.favicon };
}
// Every tab that played sound. Pages that stopped answering are left out.
async function listMedia(w) {
    const found = await Promise.all(w.tabs.filter((t) => t.media && !t.sleeping).map(mediaOf));
    return found.filter((m) => m !== null);
}
function mediaCommand(tab, command, value) {
    if (tab.sleeping || !media_1.MEDIA_COMMANDS.includes(command) || typeof value !== 'number' || !Number.isFinite(value))
        return;
    // The second argument counts as a user gesture, which play() and picture-in-picture require.
    tab.view.webContents.mainFrame.executeJavaScript(`window[Symbol.for('ambaser.media')]?.(${JSON.stringify(command)}, ${value})`, true).catch((err) => console.error(`media: ${err.message}`));
}
function pageQr(w) {
    const url = w.activeTab ? (0, url_1.displayUrl)(w.activeTab.url) : '';
    if (!/^https?:/.test(url))
        return null;
    try {
        const qr = (0, qrcode_generator_1.default)(0, 'M');
        qr.addData(url);
        qr.make();
        return { url, image: qr.createDataURL(6, 24) };
    }
    catch {
        return { url, image: null };
    }
}
function registerIpc() {
    onQuery('palette:rank', (_w, json) => {
        const { query, texts } = JSON.parse(json);
        if (typeof query !== 'string' || !Array.isArray(texts) || texts.length > 500)
            return [];
        const lists = texts.map((t) => (Array.isArray(t) ? t.filter((x) => typeof x === 'string').map((x) => x.slice(0, 300)) : []));
        return (0, palette_1.rank)(query.slice(0, 200), lists.map((_, i) => i), (i) => lists[i]).map((r) => r.item);
    });
    onQuery('page:qr', (w) => pageQr(w));
    onQuery('profiles:list', () => ({ current: (0, profiles_1.currentProfile)().id, profiles: (0, profiles_1.listProfiles)() }));
    onQuery('profiles:open', (_w, id) => (0, profiles_1.openProfile)(id));
    onQuery('profiles:add', (_w, name) => {
        const error = (0, profiles_1.addProfile)(name);
        showProfiles();
        return error;
    });
    onQuery('profiles:update', (_w, json) => {
        const { id, name, color } = JSON.parse(json);
        const error = (0, profiles_1.updateProfile)(String(id), String(name), color);
        showProfiles();
        return error;
    });
    onQuery('profiles:remove', (w, id) => deleteProfile(w, id));
    onCommand('tab:new', (w, url) => {
        const target = typeof url === 'string' ? (0, url_1.normalizeInput)(url) : null;
        createTab(w, target ?? url_1.HOME_URL);
    });
    onCommand('pin:bar', (_w, url, on) => {
        if (typeof url !== 'string' || typeof on !== 'boolean')
            return;
        store_1.store.setBar(url, on);
        for (const win of windows)
            broadcast(win);
    });
    onCommand('pin:remove', (_w, url) => {
        if (typeof url !== 'string')
            return;
        store_1.store.unpin(url);
        for (const win of windows)
            broadcast(win);
    });
    onCommand('page:focus', (w) => {
        const tab = w.activeTab;
        if (!tab)
            return;
        // An empty tab has nothing to type into, so the address bar gets the keyboard, as when switching to it.
        if (tab.url === url_1.BLANK_URL || tab.url === url_1.HOME_URL)
            focusAddress(w);
        else
            tab.view.webContents.focus();
    });
    onCommand('adblock:toggle', (w) => {
        store_1.store.setAdblock(!store_1.store.adblock());
        (0, adblock_1.applyAdblock)();
        if (w.activeTab)
            reload(w.activeTab.view.webContents);
        for (const win of windows)
            broadcast(win);
    });
    onCommand('lyrics:set', (_w, on) => {
        if (typeof on !== 'boolean')
            return;
        store_1.store.setLyrics(on);
        for (const win of windows)
            broadcast(win);
    });
    onCommand('wa:privacy', (_w, which, on) => (0, wa_privacy_1.chooseWaPrivacy)(which, on));
    onCommand('mini:style', (_w, on) => {
        if (typeof on !== 'boolean' || on === store_1.store.miniIsland())
            return;
        store_1.store.setMiniIsland(on);
        (0, mini_player_1.reopenMiniPlayer)(); // an open one changes at once
        for (const win of windows)
            broadcast(win);
    });
    onCommand('mini:glass', (_w, on) => {
        if (typeof on !== 'boolean' || on === store_1.store.miniGlass())
            return;
        store_1.store.setMiniGlass(on);
        (0, mini_player_1.reopenMiniPlayer)(); // the window is made for it
        for (const win of windows)
            broadcast(win);
    });
    onCommand('mini:auto', (_w, when) => {
        if (!store_1.MINI_AUTO.includes(when) || when === store_1.store.miniAuto())
            return;
        store_1.store.setMiniAuto(when);
        for (const win of windows)
            broadcast(win);
    });
    onQuery('mini:glass-status', () => (0, mini_player_1.screenAccess)());
    onQuery('mini:glass-allow', () => (0, mini_player_1.askScreenAccess)());
    onQuery('media:list', (w) => listMedia(w));
    onCommand('media:command', (w, id, command, value) => {
        const tab = findTab(w, id);
        if (tab)
            mediaCommand(tab, command, value);
    });
    onCommand('media:mini', (w, id) => {
        const tab = findTab(w, id);
        if (tab && !tab.sleeping)
            openMini(w, tab, false);
    });
    onCommand('window:incognito', () => createWindow(true));
    onCommand('page:devtools', ({ activeTab }) => activeTab?.view.webContents.toggleDevTools());
    onCommand('memory:show', memoryReport);
    onCommand('tab:close', (w, id) => closeTab(w, Number(id)));
    onCommand('split:toggle', (w, id) => toggleSplit(w, typeof id === 'number' ? id : undefined));
    // Settings get a tab of their own: the one already showing them, an empty one in front, or a new one.
    onCommand('settings:open', (w) => {
        const open = w.tabs.find((t) => t.settings);
        if (open)
            return activate(w, open);
        const tab = w.activeTab;
        if (!tab || (tab.url !== url_1.HOME_URL && tab.url !== url_1.BLANK_URL))
            return createTab(w, url_1.HOME_URL, null, true);
        tab.settings = true;
        w.chrome.webContents.focus();
        broadcast(w);
    });
    onCommand('tab:activate', (w, id) => {
        const tab = findTab(w, id);
        if (tab)
            activate(w, tab);
    });
    onCommand('window:action', ({ win }, action) => {
        if (action === 'close')
            win.close();
        else if (action === 'minimize' && IS_MAC && win.isFullScreen()) {
            // macOS ignores minimize on a full screen window, so it leaves full screen first.
            win.once('leave-full-screen', () => win.minimize());
            win.setFullScreen(false);
        }
        else if (action === 'minimize')
            win.minimize();
        else if (action === 'fullscreen')
            win.setFullScreen(!win.isFullScreen());
    });
    onCommand('tab:drop', (w, id, drop) => {
        if (typeof drop !== 'object' || drop === null)
            return;
        const tab = findTab(w, id);
        if (tab)
            dropTab(w, tab, drop);
    });
    onCommand('tab:drag', (w, id, phase, x, y) => {
        if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y))
            return;
        if (phase === 'start') {
            endTabDrag({ x, y });
            const tab = findTab(w, id);
            if (!tab)
                return;
            tabDrag = { tab, source: w, holder: w, following: false, grab: { x: 0, y: 0 }, size: { width: 0, height: 0 } };
            if (w.tabs.length > 1 && !tab.settings)
                prepareSpare(w);
            // Taken, it is in front, joined to the toolbar under it, as in Chrome; a split view keeps its two pages.
            if (!w.pair?.includes(tab))
                activate(w, tab);
        }
        if (tabDrag?.source !== w || tabDrag.tab.id !== id)
            return;
        const point = { x: Math.round(x), y: Math.round(y) };
        if (phase === 'end')
            endTabDrag(point);
        else
            moveTabDrag(tabDrag, point);
    });
    onCommand('tab:menu', (w, id) => {
        const tab = findTab(w, id);
        if (tab)
            showTabMenu(w, tab);
    });
    onCommand('group:update', (w, id, patch) => {
        const group = w.groups.find((g) => g.id === id);
        if (!group)
            return;
        (0, groups_1.patchGroup)(group, patch);
        broadcast(w);
    });
    onCommand('group:ungroup', (w, id) => {
        for (const tab of w.tabs)
            if (tab.groupId === id)
                tab.groupId = null;
        pruneGroups(w);
        broadcast(w);
    });
    onCommand('group:close', (w, id) => {
        for (const tab of w.tabs.filter((t) => t.groupId === id))
            closeTab(w, tab.id);
    });
    onCommand('nav:go', (w, input) => {
        const target = typeof input === 'string' ? (0, url_1.normalizeInput)(input) : null;
        if (!target || !w.activeTab)
            return;
        load(w.activeTab.view.webContents, target);
    });
    onCommand('nav:back', ({ activeTab }) => {
        if (activeTab)
            goBack(activeTab.view.webContents);
    });
    onCommand('nav:forward', ({ activeTab }) => {
        if (activeTab?.view.webContents.navigationHistory.canGoForward())
            activeTab.view.webContents.navigationHistory.goForward();
    });
    onCommand('nav:reload', ({ activeTab }) => {
        if (activeTab)
            reload(activeTab.view.webContents);
    });
    onCommand('nav:home', (w) => {
        if (!w.activeTab)
            return;
        w.activeTab.settings = false;
        load(w.activeTab.view.webContents, url_1.HOME_URL);
        broadcast(w);
    });
    onCommand('pin:toggle', (w) => {
        const tab = w.activeTab;
        if (!tab || !/^https?:/.test(tab.url))
            return;
        store_1.store.togglePin({ url: tab.url, title: tab.title, favicon: tab.favicon });
        broadcast(w);
    });
    onCommand('dropdown:height', (w, height) => {
        w.dropdownHeight = typeof height === 'number' && Number.isFinite(height) ? Math.round(height) : 0;
        layout(w);
    });
    onCommand('appearance:set', (_w, input) => {
        store_1.store.setAppearance((0, appearance_1.parseAppearance)(input));
        applyAppearance();
        for (const w of windows) {
            broadcast(w);
            for (const tab of w.tabs)
                if (tab.url === url_1.HOME_URL)
                    tab.view.webContents.reload(); // it reads the theme when it loads
        }
    });
    onQuery('site:info', (w) => siteInfo(w));
    onQuery('site:permission', (w, json) => {
        const { origin, kind, value } = JSON.parse(json);
        onSite(w, origin, (ses, site) => {
            if (site.permissions)
                (0, permissions_1.setSitePermission)(ses, site.origin, kind, value);
        });
    });
    onQuery('site:forget-certificate', (w, origin) => onSite(w, origin, (ses, site) => (0, app_pages_1.forgetCertificate)(ses, site.host)));
    onQuery('history:search', (_w, query) => (0, suggest_1.searchHistory)((0, history_1.allHistory)(), query));
    onQuery('history:remove', (_w, url) => (0, history_1.removeVisit)(url));
    onQuery('downloads:list', (w) => (0, downloads_1.downloadList)(w.partition));
    onCommand('downloads:action', (w, id, action) => {
        if (typeof id === 'number' && typeof action === 'string')
            (0, downloads_1.downloadAction)(w.partition, id, action);
    });
    (0, downloads_1.onDownloadsChange)(() => {
        for (const w of windows)
            if (!w.chrome.webContents.isDestroyed())
                w.chrome.webContents.send('downloads:update', (0, downloads_1.downloadList)(w.partition));
    });
    onQuery('history:list', (_w, query) => (0, suggest_1.searchHistory)((0, history_1.allHistory)(), query, Infinity));
    onQuery('history:clear', () => (0, history_1.clearHistory)());
    onQuery('tab:preview', (w, id) => previewTab(w, Number(id)));
    onCommand('find:query', (w, text, forward, next) => {
        const wc = w.activeTab?.view.webContents;
        if (!wc || typeof text !== 'string')
            return;
        w.finding = true;
        // findNext true starts a new search; false steps through the current one.
        if (text)
            wc.findInPage(text, { forward: forward !== false, findNext: next !== true });
        else
            wc.stopFindInPage('clearSelection');
    });
    onCommand('find:stop', stopFind);
    onCommand('zoom:step', ({ activeTab }, action) => {
        if (activeTab && (action === 'in' || action === 'out' || action === 'reset'))
            zoomTab(activeTab, action);
    });
    onQuery('data:clear', async (w, kind) => {
        const warnings = {
            cache: 'Clear the cache?',
            cookies: 'Clear cookies and site data? You will be signed out of websites.',
            history: 'Clear all browsing history?',
            all: 'Clear everything? History, cache, cookies and site data are removed, and you will be signed out of websites.',
        };
        if (!Object.hasOwn(warnings, kind))
            return false;
        // Cancel is the default, so pressing Return or Escape deletes nothing.
        const { response } = await electron_1.dialog.showMessageBox(w.win, { type: 'warning', message: warnings[kind], detail: 'This cannot be undone.', buttons: ['Cancel', 'Clear'], defaultId: 0, cancelId: 0 });
        if (response !== 1)
            return false;
        const ses = electron_1.session.fromPartition(WEB_PARTITION); // incognito partitions live in memory only
        const all = kind === 'all';
        if (all || kind === 'cache')
            await ses.clearCache();
        if (all || kind === 'cookies')
            await ses.clearStorageData();
        if (all || kind === 'history')
            (0, history_1.clearHistory)();
        return true;
    });
    onQuery('app:version', () => electron_1.app.getVersion());
    // Updates a git checkout: pull, install new dependencies if the lock file changed, restart. Resolves to a message.
    // A git checkout updates with git pull. Anything else downloads the ZIP from the update server with the PIN.
    // Either way: install new packages if the lock file changed, then offer a restart. Resolves to a message.
    onQuery('app:update', async (w, pin) => {
        const root = electron_1.app.getAppPath();
        const sh = (cmd) => (0, util_1.promisify)(child_process_1.exec)(cmd, { cwd: root, timeout: 180000 });
        const lockFile = path.join(root, 'package-lock.json');
        const lock = () => (fs.existsSync(lockFile) ? fs.readFileSync(lockFile, 'utf8') : '');
        try {
            const before = lock();
            if (fs.existsSync(path.join(root, '.git'))) {
                // Every build rewrites dist. On Windows that can change only the line endings, and Git still refuses to
                // pull over it. All of it is built from src, so it can go back to the committed files.
                await sh('git checkout -- dist');
                const { stdout } = await sh('git pull --ff-only');
                if (/already up to date/i.test(stdout))
                    return 'Already up to date';
            }
            else {
                if (!updateUrl())
                    return 'No update server is set (updateUrl in package.json)';
                if (!pin)
                    return 'Enter the PIN first';
                const res = await electron_1.net.fetch(`${updateUrl()}/download`, { method: 'POST', headers: { 'X-Pin': pin } });
                if (res.status === 401)
                    return 'Wrong PIN';
                if (!res.ok)
                    return `Download failed (${res.status})`;
                const zip = path.join(electron_1.app.getPath('temp'), 'ambaser-update.zip');
                fs.writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
                await sh(`tar -xf "${zip}" -C "${root}" --strip-components=1`); // GitHub puts everything in one top folder
                fs.rmSync(zip, { force: true });
            }
            // Windows cannot replace Electron while it runs, so scripts/check-electron.js does it at the next "npm start".
            const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
            if (IS_WINDOWS && read('package-lock.json').packages['node_modules/electron'].version !== read('node_modules/electron/package.json').version) {
                return 'Update downloaded. To finish, close every Ambaser window (all profiles), then run npm start';
            }
            if (lock() !== before)
                await sh('npm install --no-audit --no-fund');
            await sh('npm run postinstall'); // a new Widevine signature may come without new packages; macOS then needs code signing again
            const { response } = await electron_1.dialog.showMessageBox(w.win, { type: 'info', message: 'Update downloaded', detail: 'Restart now to use it? Your tabs are restored.', buttons: ['Later', 'Restart'], defaultId: 1, cancelId: 0 });
            if (response !== 1)
                return 'Updated. Restart to use it';
            saveSession(); // app.exit skips the quit and close events that would save the tabs
            electron_1.app.relaunch({ args: (0, profiles_1.relaunchArgs)() });
            electron_1.app.exit(0);
            return 'Restarting…';
        }
        catch (err) {
            return `Update failed: ${String(err.stderr || err.message).trim().split(/\r?\n/)[0]}`;
        }
    });
    onQuery('network:get', () => store_1.store.network());
    onQuery('network:set', async (_w, json) => {
        const settings = (0, network_2.parseNetwork)(JSON.parse(json));
        if (typeof settings === 'string')
            return settings;
        try {
            (0, network_1.applyDns)(settings);
            await (0, network_1.applyProxy)(settings, [WEB_PARTITION, ...windows.map((w) => w.partition)]);
        }
        catch (err) {
            return `Could not apply: ${err.message}`;
        }
        store_1.store.setNetwork(settings);
        return '';
    });
    // Incognito typing is never sent to Google.
    onQuery('suggest', (w, query) => (w.incognito ? [] : fetchSuggestions(query)));
}
// The macOS blur material: "hud" is always dark, so light mode needs another one.
const glass = () => (electron_1.nativeTheme.shouldUseDarkColors ? 'hud' : 'under-window');
// Setting themeSource drives prefers-color-scheme in every page, including websites.
// Transparent, so the tab strip's own colours show behind them; only the symbols follow light or dark.
const captionButtons = () => ({ color: '#00000000', symbolColor: electron_1.nativeTheme.shouldUseDarkColors ? '#f5f5f7' : '#1d1d1f', height: 40 });
function applyAppearance() {
    electron_1.nativeTheme.themeSource = store_1.store.appearance().mode;
}
function createWindow(incognito = false, saved = [], torn) {
    const chromePreferences = { ...webPreferences, preload: path.join(__dirname, '../preload/preload.js') };
    const win = new electron_1.BrowserWindow({
        width: 1200,
        height: 800,
        ...torn?.bounds,
        title: windowTitle(incognito),
        icon: ICON, // Windows and Linux; macOS uses the Dock icon set at startup
        autoHideMenuBar: true, // Windows/Linux: hidden until Alt is pressed; shortcuts keep working
        show: false, // shown once the chrome UI has painted, so there is no blank flash
        backgroundColor: '#1f2125',
        // macOS glass: the system blurs what is behind the window; the chrome draws its own window buttons.
        ...(IS_MAC ? { titleBarStyle: 'hidden', vibrancy: glass(), visualEffectState: 'active', backgroundColor: '#00000000' } : {}),
        // Windows: no title bar; its own minimize, maximize and close buttons sit at the right of the tab strip.
        ...(IS_WINDOWS ? { titleBarStyle: 'hidden', titleBarOverlay: captionButtons() } : {}),
        webPreferences: chromePreferences,
    });
    const chrome = new electron_1.WebContentsView({ webPreferences: chromePreferences });
    // A partition without "persist:" lives in memory only.
    const partition = torn?.from.partition ?? (incognito ? `incognito-${++incognitoCount}` : WEB_PARTITION);
    const w = { win, chrome, tabs: [], groups: [], activeTab: null, dropdownHeight: 0, incognito, partition, away: false, held: false, pageFullscreen: false, finding: false, reveal: 0, closed: [], pair: null, raised: ++raiseCount };
    (0, app_pages_1.registerPages)(partition);
    (0, permissions_1.guardPermissions)(partition);
    (0, web_features_1.watchDownloads)(partition, () => {
        // The list pops up in the window being used, or else the first one of this session.
        const own = windows.filter((o) => o.partition === partition);
        (own.find((o) => o.win.isFocused()) ?? own[0])?.chrome.webContents.send('downloads:started');
    });
    (0, adblock_1.watchAdblock)(partition);
    (0, google_login_1.allowGoogleLogin)(partition);
    if (!torn?.spare)
        windows.push(w);
    if (incognito)
        void (0, network_1.applyProxy)(store_1.store.network(), [partition]);
    chrome.setBackgroundColor('#00000000'); // lets the page show around the dropdown
    win.contentView.addChildView(chrome);
    layout(w);
    win.on('resize', () => layout(w));
    // Besides what the page in front reports: one already hidden, behind the settings or history panel, says
    // nothing more when the window is minimized.
    win.on('minimize', () => void autoMiniPlayer(w, true));
    win.on('restore', () => void autoMiniPlayer(w, false));
    // Switching to another app does too (macOS: did-resign-active). Looked at a moment later: going to another of
    // Ambaser's windows blurs this one before focusing that one, and a dialog takes a moment to disable it.
    win.on('blur', () => {
        if (IS_MAC)
            return;
        setTimeout(() => {
            if (!win.isDestroyed() && inBackground())
                void autoMiniPlayer(w, true);
        }, 150);
    });
    win.on('focus', () => (w.raised = ++raiseCount));
    win.on('focus', () => {
        lastFocused = w;
        if (w.away && !win.isMinimized())
            void autoMiniPlayer(w, false);
    });
    // Windows, without the title bar: after a minimize the views stay hidden and the window comes back blank.
    // Hiding them first makes layout() show them again for real.
    win.on('restore', () => {
        chrome.setVisible(false);
        w.activeTab?.view.setVisible(false);
        layout(w);
    });
    if (IS_MAC) {
        const hideNativeButtons = () => win.setWindowButtonVisibility(false);
        hideNativeButtons();
        win.on('leave-full-screen', hideNativeButtons);
        // Electron does not say when macOS slides the menu bar in over a full screen window, so follow the
        // pointer: touching the top edge opens it, and it stays until the pointer is below it again.
        let watch;
        let slide;
        // Eases the push-down toward its target so the page glides with the menu bar instead of jumping.
        const setReveal = (px, instant = false) => {
            clearInterval(slide);
            if (instant || win.isDestroyed()) {
                w.reveal = px;
                if (!win.isDestroyed())
                    layout(w);
                return;
            }
            slide = setInterval(() => {
                const next = Math.abs(px - w.reveal) < 1.5 ? px : w.reveal + (px - w.reveal) * 0.3;
                w.reveal = next;
                layout(w);
                if (next === px)
                    clearInterval(slide);
            }, 16);
        };
        let target = 0;
        const aim = (px) => {
            if (px === target)
                return;
            target = px;
            setReveal(px);
        };
        win.on('enter-full-screen', () => {
            clearInterval(watch);
            watch = setInterval(() => {
                if (win.isDestroyed())
                    return clearInterval(watch);
                const point = electron_1.screen.getCursorScreenPoint();
                const top = electron_1.screen.getDisplayNearestPoint(point).bounds.y;
                if (point.y - top <= 1)
                    aim(MENU_REVEAL_HEIGHT);
                else if (point.y - top > MENU_REVEAL_HEIGHT)
                    aim(0);
            }, 80);
        });
        win.on('leave-full-screen', () => {
            clearInterval(watch);
            target = 0;
            setReveal(0, true);
        });
    }
    // Closing one of several windows forgets it, unless the others are closed soon after (see saveSession);
    // closing the last normal one keeps it for next time.
    win.on('close', () => {
        if (incognito || quitting || !windows.includes(w))
            return;
        const others = windows.some((o) => o !== w && !o.incognito);
        if (others)
            closedWindows.push({ ...windowSession(w), closedAt: Date.now() });
        saveSession(others ? w : null);
    });
    win.on('closed', () => {
        if (windows.includes(w))
            windows.splice(windows.indexOf(w), 1);
        for (const tab of w.tabs.splice(0))
            tab.view.webContents.close();
        chrome.webContents.close();
        // Electron never frees a session, so an incognito one is emptied by hand once its last window is gone (a tab
        // dragged out of an incognito window takes the same session along).
        if (incognito && !windows.some((o) => o.partition === partition)) {
            const ses = electron_1.session.fromPartition(partition);
            (0, downloads_1.forgetDownloads)(partition);
            (0, adblock_1.unwatchAdblock)(partition);
            (0, permissions_1.forgetPermissions)(ses);
            (0, app_pages_1.forgetSessionCertificates)(ses);
            void ses.clearStorageData().catch(() => { });
            void ses.clearCache().catch(() => { });
            void ses.clearAuthCache().catch(() => { });
            void ses.closeAllConnections().catch(() => { });
        }
        updateDockBadge();
    });
    chrome.webContents.once('did-finish-load', () => {
        if (torn?.spare && !windows.includes(w)) {
            if (spare?.w === w)
                spare.ready = true;
        }
        else if (torn?.dragged || torn?.spare)
            showTorn(win, tabDrag?.holder !== w);
        else
            win.show();
        void probeAv1(chrome.webContents);
    });
    chrome.webContents.on('did-finish-load', () => {
        broadcast(w);
        const url = w.activeTab?.url;
        if (!url || url === url_1.BLANK_URL || url === url_1.HOME_URL)
            focusAddress(w);
        else
            w.activeTab?.view.webContents.focus();
    });
    chrome.webContents.on('did-fail-load', (_e, code, desc, url) => console.error(`chrome load failed ${url}: ${code} ${desc}`));
    chrome.webContents.on('preload-error', (_e, file, err) => console.error(`preload error ${file}: ${err.message}`));
    chrome.webContents.on('console-message', (event) => console.log(`[chrome] ${event.message}`));
    void chrome.webContents.loadFile(path.join(__dirname, '../renderer/index.html'), { query: incognito ? { incognito: '1' } : {} });
    if (torn?.spare)
        return w;
    if (torn?.tab)
        moveTab(torn.from, torn.tab, w);
    else if (saved.length === 0)
        createTab(w, url_1.HOME_URL);
    else
        restoreTabs(w, saved);
    return w;
}
// Saves the tabs of every normal window (but `except`), so the next start reopens them. Incognito
// windows are never saved. With no normal window left, what was saved before is kept.
// A window closed in the last minute is saved too: closing all of them one after the other brings all back,
// while one closed long before the rest stays closed.
let quitting = false; // windows then close one by one, and each must not drop itself from the save
const CLOSED_KEPT_MS = 60 * 1000;
let closedWindows = []; // oldest first
// A tab showing an error page is saved as the page that failed, so being offline does not lose it.
const windowSession = (w) => ({
    tabs: w.tabs.map((t) => ({ url: (0, url_1.displayUrl)(t.url), title: t.title, favicon: t.favicon, groupId: t.groupId, pinned: t.pinned, active: t === w.activeTab })).filter((t) => isRestorable(t.url)),
    groups: w.groups.map((g) => ({ ...g })),
});
function saveSession(except = null) {
    const normal = windows.filter((w) => !w.incognito && w !== except);
    if (normal.length === 0)
        return;
    closedWindows = closedWindows.filter((c) => Date.now() - c.closedAt < CLOSED_KEPT_MS);
    // The closed ones first, so the window still open comes back on top.
    const saved = [...closedWindows, ...normal.map(windowSession)].filter((s) => s.tabs.length > 0);
    store_1.store.setLastSession(saved.flatMap((s, window) => s.tabs.map((t) => ({ ...t, window }))), saved.flatMap((s) => s.groups));
}
electron_1.app.on('will-quit', () => electron_1.globalShortcut.unregisterAll());
electron_1.app.on('before-quit', () => {
    saveSession();
    quitting = true;
});
// The first window of a run (or after all were closed) reopens the windows and tabs that were open last time.
function reopenWindow() {
    closedWindows = []; // they are among the windows reopened here
    const byWindow = new Map();
    for (const tab of store_1.store.lastSession().filter((t) => isRestorable(t.url))) {
        const key = typeof tab.window === 'number' ? tab.window : 0;
        byWindow.set(key, [...(byWindow.get(key) ?? []), tab]);
    }
    if (byWindow.size === 0)
        createWindow();
    for (const tabs of byWindow.values())
        createWindow(false, tabs);
}
const isRestorable = (url) => url === url_1.HOME_URL || (/^https?:/.test(url) && (0, url_1.isAllowedUrl)(url));
// Puts back the saved tabs, their groups and the tab that was in front.
function restoreTabs(w, saved) {
    const groups = (0, groups_1.reviveGroups)(store_1.store.lastGroups(), saved.map((t) => t.groupId), () => nextGroupId++);
    w.groups.push(...groups.values());
    for (const site of saved) {
        const count = w.tabs.length;
        createTab(w, site.url, groups.get(site.groupId ?? -1)?.id ?? null);
        // Saved in strip order, so the pinned ones come first again.
        if (site.pinned === true && w.tabs.length > count && w.activeTab)
            (0, groups_1.pinTab)(w.tabs, w.activeTab, true);
    }
    broadcast(w);
    const front = w.tabs[saved.findIndex((t) => t.active)];
    if (front)
        activate(w, front);
}
// Runs something on the focused window, if there is one.
function onWindow(action) {
    return () => {
        const w = focusedWindow();
        if (w)
            action(w);
    };
}
// Shows the zoom bubble under the address bar, as Chrome does after every change.
function showZoom(tab) {
    const w = windows.find((o) => o.activeTab === tab);
    if (w && !w.chrome.webContents.isDestroyed())
        w.chrome.webContents.send('zoom:show', zoomOf(tab));
}
function zoomTab(tab, action) {
    if (tab.settings)
        return; // the page behind the settings panel
    const wc = tab.view.webContents;
    wc.setZoomFactor((0, zoom_1.nextZoom)(wc.getZoomFactor() * 100, action) / 100);
    if (action === 'reset' && tab.pinch !== 1) {
        tab.pinch = 1;
        wc.send('zoom:unpinch');
    }
    for (const w of windows)
        broadcast(w); // Chromium zooms every tab of the site
    showZoom(tab);
}
function zoom(action) {
    return onWindow(({ activeTab }) => {
        if (activeTab)
            zoomTab(activeTab, action);
    });
}
// Sends the keyboard to the browser's own bar and tells it what to open.
function toChrome(channel) {
    return onWindow((w) => {
        w.chrome.webContents.focus();
        w.chrome.webContents.send(channel);
    });
}
function stepTab(step) {
    return onWindow((w) => {
        const index = w.tabs.findIndex((t) => t === w.activeTab);
        const tab = w.tabs[(index + step + w.tabs.length) % w.tabs.length];
        if (tab)
            activate(w, tab);
    });
}
function reopenTab() {
    const w = focusedWindow();
    const url = w?.closed.pop();
    if (w && url)
        createTab(w, url);
}
function openTab() {
    const w = focusedWindow();
    if (w)
        createTab(w, url_1.HOME_URL);
    else
        createWindow();
}
// Replacing the default menu, so the standard app, edit and window menus (copy, paste, quit) stay.
function buildMenu() {
    const page = () => focusedWindow()?.activeTab?.view.webContents;
    // Chrome's shortcuts that have no menu entry of their own.
    const hidden = (accelerator, click) => ({ label: accelerator, accelerator, visible: false, click });
    const active = () => focusedWindow()?.activeTab;
    const showTab = (index) => {
        const w = focusedWindow();
        const tab = w?.tabs[index < 0 ? w.tabs.length - 1 : index];
        if (w && tab)
            activate(w, tab);
    };
    const back = () => {
        const wc = page();
        if (wc)
            goBack(wc);
    };
    const forward = () => {
        const history = page()?.navigationHistory;
        if (history?.canGoForward())
            history.goForward();
    };
    const extra = [
        // 1 to 8 pick that tab, 9 the last one.
        ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => hidden(`CmdOrCtrl+${n}`, () => showTab(n === 9 ? -1 : n - 1))),
        hidden('CmdOrCtrl+Alt+Right', stepTab(1)),
        hidden('CmdOrCtrl+Alt+Left', stepTab(-1)),
        hidden('CmdOrCtrl+Shift+]', stepTab(1)),
        hidden('CmdOrCtrl+Shift+[', stepTab(-1)),
    ];
    electron_1.Menu.setApplicationMenu(electron_1.Menu.buildFromTemplate([
        ...(IS_MAC ? [{ role: 'appMenu' }] : []),
        {
            label: 'File',
            submenu: [
                { label: 'New Tab', accelerator: 'CmdOrCtrl+T', click: openTab },
                { label: 'New Window', accelerator: 'CmdOrCtrl+N', click: () => createWindow() },
                { label: 'New Incognito Window', accelerator: 'CmdOrCtrl+Shift+N', click: () => createWindow(true) },
                { label: 'Reopen Closed Tab', accelerator: 'CmdOrCtrl+Shift+T', click: reopenTab },
                { type: 'separator' },
                { label: 'Open Address Bar', accelerator: 'CmdOrCtrl+L', click: toChrome('address:focus') },
                { label: 'Find in Page', accelerator: 'CmdOrCtrl+F', click: toChrome('find:show') },
                { label: 'Command Palette…', accelerator: 'CmdOrCtrl+K', click: toChrome('palette:show') },
                { label: 'Split View', accelerator: 'CmdOrCtrl+\\', click: onWindow((w) => toggleSplit(w)) },
                { label: 'Blur WhatsApp', accelerator: 'CmdOrCtrl+Shift+B', click: () => (0, wa_privacy_1.toggleWaPrivacy)() },
                { label: 'Next Tab', accelerator: 'Ctrl+Tab', click: stepTab(1) },
                { label: 'Previous Tab', accelerator: 'Ctrl+Shift+Tab', click: stepTab(-1) },
                {
                    label: 'Close Tab',
                    accelerator: 'CmdOrCtrl+W',
                    click: () => {
                        const w = focusedWindow();
                        if (w?.activeTab)
                            closeTab(w, w.activeTab.id);
                    },
                },
                { label: 'Close Window', accelerator: 'CmdOrCtrl+Shift+W', click: () => focusedWindow()?.win.close() },
                { label: 'Print…', accelerator: 'CmdOrCtrl+P', click: () => page()?.print() },
                ...extra,
            ],
        },
        { role: 'editMenu' },
        {
            label: 'View',
            submenu: [
                { label: 'Reload Page', accelerator: 'CmdOrCtrl+R', click: () => {
                        const wc = page();
                        if (wc)
                            reload(wc);
                    } },
                { label: 'Force Reload', accelerator: 'CmdOrCtrl+Shift+R', click: () => page()?.reloadIgnoringCache() },
                hidden('CmdOrCtrl+Alt+I', () => page()?.toggleDevTools()),
                { label: 'Toggle Developer Tools', accelerator: 'F12', click: () => page()?.toggleDevTools() },
                { label: 'Toggle Developer Tools', accelerator: 'CmdOrCtrl+Shift+I', visible: false, click: () => page()?.toggleDevTools() },
                { label: 'Toggle Browser UI Developer Tools', accelerator: 'CmdOrCtrl+Alt+Shift+I', click: () => focusedWindow()?.chrome.webContents.toggleDevTools() },
                { role: 'togglefullscreen' },
                { type: 'separator' },
                { label: 'Zoom In', accelerator: 'CmdOrCtrl+Plus', click: zoom('in') },
                { label: 'Zoom In', accelerator: 'CmdOrCtrl+=', visible: false, click: zoom('in') },
                { label: 'Zoom Out', accelerator: 'CmdOrCtrl+-', click: zoom('out') },
                { label: 'Actual Size', accelerator: 'CmdOrCtrl+0', click: zoom('reset') },
                { type: 'separator' },
                { label: 'Reset Site Permissions', click: () => {
                        (0, permissions_1.resetPermissions)();
                        (0, app_pages_1.forgetCertificates)();
                    } },
                { label: 'Open Downloads Folder', click: () => void electron_1.shell.openPath(electron_1.app.getPath('downloads')) },
            ],
        },
        {
            label: 'History',
            submenu: [
                { label: 'Back', accelerator: 'CmdOrCtrl+[', click: back },
                { label: 'Forward', accelerator: 'CmdOrCtrl+]', click: forward },
                { label: 'Home', accelerator: 'CmdOrCtrl+Shift+H', click: () => {
                        const wc = page();
                        if (wc)
                            load(wc, url_1.HOME_URL);
                    } },
                { label: 'Pin or Unpin This Page', accelerator: 'CmdOrCtrl+D', click: () => {
                        const tab = active();
                        if (!tab || !/^https?:/.test(tab.url))
                            return;
                        store_1.store.togglePin({ url: tab.url, title: tab.title, favicon: tab.favicon });
                        for (const w of windows)
                            broadcast(w);
                    } },
                { type: 'separator' },
                {
                    label: 'Show History',
                    accelerator: IS_MAC ? 'Cmd+Y' : 'Ctrl+H', // Cmd+H hides the app on macOS
                    click: () => {
                        const w = focusedWindow() ?? createWindow();
                        w.chrome.webContents.focus();
                        w.chrome.webContents.send('history:show');
                    },
                },
            ],
        },
        { role: 'windowMenu' },
    ]));
}
// 4K on YouTube often comes as AV1. Without a hardware AV1 decoder the CPU decodes it, running hot and
// dropping frames, so preload/page.ts then has YouTube send VP9, which most GPUs decode. Asked once a run
// in our own page (the main process has no media stack) and kept, so the next start knows before any tab loads.
let av1Probed = false;
async function probeAv1(chrome) {
    if (av1Probed)
        return;
    av1Probed = true;
    const probe = `navigator.mediaCapabilities.decodingInfo({ type: 'media-source', video: { contentType: 'video/webm; codecs="av01.0.12M.08"', width: 3840, height: 2160, bitrate: 20000000, framerate: 60 } }).then((r) => r.supported && r.powerEfficient)`;
    const efficient = await chrome.executeJavaScript(probe).catch(() => null);
    if (typeof efficient === 'boolean')
        store_1.store.setAv1Efficient(efficient);
}
// Asked by the page preload as a YouTube page starts. Unknown (the very first start) leaves AV1 allowed.
electron_1.ipcMain.on('media:av1', (event) => (event.returnValue = store_1.store.av1Efficient() !== false));
// The VPN was removed (macOS and Windows had it). A crash could leave its tunnel running, still holding
// the program: stop it, then drop the program, its config and the WARP key. A failure must not stop startup.
function removeVpn() {
    const folder = path.join(electron_1.app.getPath('userData'), 'vpn');
    if (!fs.existsSync(folder))
        return;
    const [command, args] = IS_WINDOWS ? ['taskkill', ['/F', '/IM', 'wireproxy-1.1.3.exe']] : ['pkill', ['-f', path.join(folder, 'wireproxy')]];
    (0, child_process_1.execFile)(command, args, { windowsHide: true }, () => fs.promises.rm(folder, { recursive: true, force: true, maxRetries: 5 }).catch((err) => console.error(`vpn cleanup: ${err.message}`)));
}
// Every page, popup and dragged-out window; the check itself starts here so it is ready by the first page.
electron_1.app.on('web-contents-created', (_event, wc) => (0, uploads_1.guardUploads)(wc));
electron_1.app.whenReady().then(async () => {
    electron_1.app.dock?.setIcon(ICON);
    if ((0, profiles_1.mustPickProfile)())
        await (0, profile_picker_1.pickProfile)(APP_NAME, ICON);
    (0, history_1.loadHistory)();
    (0, store_1.loadStore)();
    void checkVersion();
    setInterval(() => void checkVersion(), 60 * 60 * 1000);
    applyAppearance();
    electron_1.nativeTheme.on('updated', () => {
        if (IS_MAC)
            for (const w of windows)
                w.win.setVibrancy(glass());
        if (IS_WINDOWS)
            for (const w of windows)
                w.win.setTitleBarOverlay(captionButtons());
    });
    // Network settings go in before the first page loads.
    (0, network_1.applyDns)(store_1.store.network());
    await (0, network_1.applyProxy)(store_1.store.network(), [WEB_PARTITION]);
    removeVpn();
    registerIpc();
    if (!electron_1.globalShortcut.register(MINI_KEY, () => void toggleMiniPlayer()))
        console.error(`${MINI_KEY} is taken by another app`);
    buildMenu();
    (0, profiles_1.watchProfiles)(showProfiles);
    void (0, adblock_1.loadAdblock)(WEB_PARTITION); // not awaited: the first start downloads the filter lists
    // A page opened before Widevine is ready cannot play protected media. Offline, start without it. The
    // first download can be slow: after 10 seconds it goes on in the background, and DRM pages need a reload or restart.
    const widevine = components?.whenReady().catch((err) => console.error(`widevine: ${err.message}`));
    await Promise.race([widevine, new Promise((resolve) => setTimeout(resolve, 10000))]);
    reopenWindow();
    (0, profile_picker_1.closePicker)();
    setInterval(() => {
        for (const w of windows)
            for (const tab of w.tabs)
                void sleepUnlessPlaying(w, tab);
        saveSession(); // a crash, a kill or a Windows shutdown loses at most this minute of tabs
    }, 60 * 1000);
    setInterval(relieveMemory, 20 * 1000);
    electron_1.app.on('activate', () => {
        if (electron_1.BrowserWindow.getAllWindows().length === 0)
            return reopenWindow();
        // While a picture-in-picture window is up, macOS counts it as open and does not bring back a minimized one.
        if (windows.every((w) => w.win.isMinimized()))
            windows[windows.length - 1]?.win.restore();
    });
});
electron_1.app.on('window-all-closed', () => {
    // An extra profile quits with its last window, even on macOS, so it frees its memory and can be deleted.
    if (process.platform !== 'darwin' || (0, profiles_1.currentProfile)().id)
        electron_1.app.quit();
});
// Electron rejects bad certificates. Accept one only for a host the user trusted on the warning page.
electron_1.app.on('certificate-error', (event, webContents, url, _error, certificate, callback) => {
    event.preventDefault();
    callback((0, app_pages_1.isTrusted)(webContents.session, url, certificate.fingerprint));
});
