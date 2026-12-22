"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Runs in web pages and exposes nothing to them. Electron can only answer "allowed or not", so a site
// that has never asked about notifications would read "denied" and never ask. This reports "default".
const electron_1 = require("electron");
if (electron_1.ipcRenderer.sendSync('permission:notifications') === 'default') {
    electron_1.contextBridge.executeInMainWorld({
        func: () => {
            let state = 'default';
            const request = Notification.requestPermission.bind(Notification);
            Object.defineProperty(Notification, 'permission', { configurable: true, get: () => state });
            Notification.requestPermission = async (callback) => {
                state = await request();
                callback?.(state);
                return state;
            };
        },
    });
}
// The media control center drives the page's player from here. It notes the page's own media-session
// handlers (they cannot be read back later) and the elements that played, which can be detached
// (new Audio()). The main process calls it through executeJavaScript; it only calls the page's own player.
// shortcut: top frame only, so a player inside an iframe is not seen; add nodeIntegrationInSubFrames if needed.
electron_1.contextBridge.executeInMainWorld({
    func: () => {
        const handlers = new Map();
        let position = null;
        let played = []; // newest first
        let current = null;
        const session = navigator.mediaSession;
        if (session) {
            const setHandler = session.setActionHandler.bind(session);
            session.setActionHandler = (action, handler) => {
                if (handler)
                    handlers.set(action, handler);
                else
                    handlers.delete(action);
                setHandler(action, handler);
            };
            const setPosition = session.setPositionState.bind(session);
            session.setPositionState = (state) => {
                position = state?.duration ? { ...state, at: performance.now() } : null;
                setPosition(state);
            };
        }
        // The last element that played is not always the player: Spotify adds a moving picture without sound to
        // some songs, and a site can start the next song's element early. So it is the newest one now playing
        // that is not such a picture, or else the one that was.
        const isPicture = (media) => media.muted && !media.webkitAudioDecodedByteCount;
        const element = () => {
            const players = played.filter((media) => !isPicture(media));
            const active = players.find((media) => !media.paused && !media.ended);
            if (active)
                current = active;
            else if (!current || (isPicture(current) && players.length > 0))
                current = players[0] ?? played[0] ?? null;
            return current ?? document.querySelector('video, audio');
        };
        const note = (media) => {
            played = [media, ...played.filter((other) => other !== media)].slice(0, 5);
            media.addEventListener('timeupdate', element); // keeps track while nothing asks
        };
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () {
            note(this);
            return play.call(this);
        };
        document.addEventListener('play', (event) => note(event.target), true);
        Object.defineProperty(window, Symbol.for('ambaser.media'), {
            value: (command, value) => {
                const media = element();
                const meta = session?.metadata;
                const playing = media ? !media.paused : session?.playbackState === 'playing';
                const call = (action, details = {}) => {
                    const handler = handlers.get(action);
                    handler?.({ action, ...details });
                    return !!handler;
                };
                if (command === 'state') {
                    let duration = media && Number.isFinite(media.duration) ? media.duration : 0;
                    let time = media?.currentTime ?? 0;
                    if (position) {
                        duration = position.duration ?? 0;
                        time = (position.position ?? 0) + (playing ? ((performance.now() - position.at) / 1000) * (position.playbackRate ?? 1) : 0);
                    }
                    if (!media && !meta)
                        return null;
                    return {
                        title: meta?.title || document.title,
                        artist: meta?.artist ?? '',
                        artwork: meta?.artwork.at(-1)?.src ?? '', // listed small to large
                        playing,
                        duration,
                        time: Math.min(Math.max(time, 0), duration),
                        canPrevious: handlers.has('previoustrack'),
                        canNext: handlers.has('nexttrack'),
                        // Spotify and others play audio through a video element, which has no picture to show.
                        canPip: media instanceof HTMLVideoElement && media.videoWidth > 0 && document.pictureInPictureEnabled,
                        volume: media ? (media.muted ? 0 : media.volume) : null,
                    };
                }
                if (command === 'playpause') {
                    if (!call(playing ? 'pause' : 'play'))
                        void (playing ? media?.pause() : media?.play());
                }
                else if (command === 'previoustrack' || command === 'nexttrack')
                    call(command);
                else if (command === 'seekbackward' || command === 'seekforward') {
                    const offset = command === 'seekbackward' ? -10 : 10;
                    if (!call(command, { seekOffset: 10 }) && media)
                        media.currentTime += offset;
                }
                else if (command === 'seekto') {
                    if (!call('seekto', { seekTime: value }) && media)
                        media.currentTime = value;
                }
                else if (command === 'volume' && media) {
                    media.volume = Math.min(1, Math.max(0, value));
                    if (value > 0)
                        media.muted = false;
                }
                else if (command === 'pip' && media instanceof HTMLVideoElement) {
                    void (document.pictureInPictureElement ? document.exitPictureInPicture() : media.requestPictureInPicture());
                }
                return null;
            },
        });
    },
});
// Where this machine cannot decode AV1 in hardware, YouTube is told AV1 is unsupported and sends VP9,
// which keeps 4K smooth and the CPU cool (see probeAv1 in main.ts).
if (/(^|\.)youtube\.com$/.test(location.hostname) && electron_1.ipcRenderer.sendSync('media:av1') === false) {
    electron_1.contextBridge.executeInMainWorld({
        func: () => {
            const av1 = (type) => /av01/i.test(String(type ?? ''));
            const isTypeSupported = MediaSource.isTypeSupported.bind(MediaSource);
            MediaSource.isTypeSupported = (type) => !av1(type) && isTypeSupported(type);
            const canPlayType = HTMLMediaElement.prototype.canPlayType;
            HTMLMediaElement.prototype.canPlayType = function (type) {
                return av1(type) ? '' : canPlayType.call(this, type);
            };
            const decodingInfo = MediaCapabilities.prototype.decodingInfo;
            MediaCapabilities.prototype.decodingInfo = function (config) {
                if (av1(config?.video?.contentType))
                    return Promise.resolve({ supported: false, smooth: false, powerEfficient: false });
                return decodingInfo.call(this, config);
            };
        },
    });
}
// Two-finger swipe left/right goes back/forward, with an arrow bubble like Chrome's. It only starts when
// nothing under the pointer can scroll that way and the page did not claim the wheel for itself.
const SWIPE_DISTANCE = 160; // horizontal scroll, in pixels, that arms the navigation
const SWIPE_QUIET_MS = 200; // a pause this long separates two gestures, so leftover momentum never counts
let swipe = null;
let ignoring = false; // this gesture is a normal scroll, or is already over
let lastWheel = performance.now(); // momentum from the previous page's swipe must not start another one
let release;
let bubble = null;
function canScroll(path, left) {
    // A pinched-in page first moves about inside the window.
    const view = window.visualViewport;
    if (view && view.scale > 1 && (left ? view.offsetLeft > 1 : view.offsetLeft < document.documentElement.clientWidth - view.width - 1))
        return true;
    return path.some((node) => {
        if (!(node instanceof Element))
            return false;
        const root = node === document.scrollingElement;
        const outer = node === document.documentElement || node === document.body;
        const { overflowX, overscrollBehaviorX } = getComputedStyle(node);
        // The page asked to keep sideways overscroll to itself.
        if (outer && overscrollBehaviorX !== 'auto')
            return true;
        const max = node.scrollWidth - node.clientWidth;
        if (max <= 1 || !(root ? !/hidden|clip/.test(overflowX) : /auto|scroll/.test(overflowX)))
            return false;
        // Right-to-left content counts scrollLeft from 0 down to -max.
        const position = getComputedStyle(node).direction === 'rtl' ? node.scrollLeft + max : node.scrollLeft;
        return left ? position > 1 : position < max - 1;
    });
}
function draw() {
    if (!swipe?.allowed)
        return;
    const back = swipe.direction === 'back';
    const progress = Math.max(0, Math.min(1, swipe.distance / SWIPE_DISTANCE));
    if (!bubble) {
        bubble = document.createElement('div');
        bubble.style.cssText = 'all:initial;position:fixed;top:50%;width:44px;height:44px;margin-top:-22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:24px/1 system-ui;box-shadow:0 2px 10px rgba(0,0,0,.35);z-index:2147483647;pointer-events:none';
        document.documentElement.append(bubble);
    }
    bubble.textContent = back ? '←' : '→';
    bubble.style.left = back ? `${progress * 68 - 52}px` : 'auto';
    bubble.style.right = back ? 'auto' : `${progress * 68 - 52}px`;
    bubble.style.opacity = String(Math.min(1, progress * 2));
    bubble.style.background = progress === 1 ? '#1a73e8' : '#fff';
    bubble.style.color = progress === 1 ? '#fff' : '#1a73e8';
}
// Fingers lifted: navigate if the swipe went far enough.
function endSwipe() {
    clearTimeout(release);
    if (swipe?.allowed && swipe.distance >= SWIPE_DISTANCE)
        electron_1.ipcRenderer.send('swipe:go', swipe.direction);
    if (swipe)
        ignoring = true; // the momentum that follows belongs to this gesture
    swipe = null;
    bubble?.remove();
    bubble = null;
}
function onSwipe(dx, dy, path) {
    const now = performance.now();
    if (now - lastWheel > SWIPE_QUIET_MS) {
        endSwipe();
        ignoring = false;
    }
    lastWheel = now;
    if (ignoring)
        return;
    if (!swipe) {
        if (Math.abs(dx) <= Math.abs(dy) * 2 || canScroll(path, dx < 0)) {
            ignoring = Math.abs(dx) + Math.abs(dy) > 4; // tiny first movements do not decide yet
            return;
        }
        const started = { direction: (dx < 0 ? 'back' : 'forward'), distance: 0, allowed: false };
        swipe = started;
        void electron_1.ipcRenderer.invoke('swipe:can', started.direction).then((allowed) => {
            started.allowed = allowed;
            if (swipe === started)
                draw();
        }, () => { }); // popups have no history gesture
    }
    swipe.distance = Math.max(0, swipe.distance + (swipe.direction === 'back' ? -dx : dx));
    draw();
    // The main process reports the lift; this covers the case where it does not.
    clearTimeout(release);
    release = setTimeout(endSwipe, 500);
}
window.addEventListener('wheel', (event) => {
    if (!event.isTrusted || event.ctrlKey || event.shiftKey || event.deltaMode !== 0)
        return;
    const path = event.composedPath();
    // Checked after the page's own listeners had their chance to cancel the event.
    setTimeout(() => {
        if (!event.defaultPrevented)
            onSwipe(event.deltaX, event.deltaY, path);
    });
}, { passive: true });
window.addEventListener('pageshow', () => (lastWheel = performance.now()));
electron_1.ipcRenderer.on('swipe:end', endSwipe);
// A trackpad pinch magnifies the page smoothly, as in Chrome; Electron has that off. The browser shows how far.
const MAX_PINCH = 5; // as in shared/zoom.ts, which a sandboxed preload cannot load
electron_1.webFrame.setVisualZoomLevelLimits(1, MAX_PINCH);
let pinch = 1;
function reportPinch() {
    const scale = window.visualViewport?.scale ?? 1;
    if (Math.abs(scale - pinch) < 0.001)
        return; // resizing the window fires this too
    pinch = scale;
    electron_1.ipcRenderer.send('zoom:pinch', scale);
}
window.visualViewport?.addEventListener('resize', reportPinch);
window.addEventListener('pageshow', (event) => {
    if (event.persisted)
        pinch = 1; // back from the cache; the browser counts from 1 again
    reportPinch();
});
// The limits are the only way to set the scale from here.
electron_1.ipcRenderer.on('zoom:unpinch', () => {
    electron_1.webFrame.setVisualZoomLevelLimits(1, 1);
    electron_1.webFrame.setVisualZoomLevelLimits(1, MAX_PINCH);
});
document.addEventListener('visibilitychange', () => electron_1.ipcRenderer.send('page:visibility', document.hidden));
// The sandboxed preload cannot load another file, so the lock button lives here.
// Tried more than once: this script can run before the address or the document exists.
const WA_BUTTON_ID = 'ambaser-wa-privacy';
const WA_BUTTON_SIZE = 44;
let waButtonMounted = false;
function placeWaButtonOnPage(right, bottom) {
    const margin = 8;
    const width = window.innerWidth || 1200;
    const height = window.innerHeight || 800;
    const maxRight = Math.max(margin, width - WA_BUTTON_SIZE - margin);
    const maxBottom = Math.max(margin, height - WA_BUTTON_SIZE - margin);
    const r = typeof right === 'number' && Number.isFinite(right) ? right : 20;
    const b = typeof bottom === 'number' && Number.isFinite(bottom) ? bottom : 96;
    return { right: Math.min(maxRight, Math.max(margin, r)), bottom: Math.min(maxBottom, Math.max(margin, b)) };
}
function mountWaButton() {
    if (waButtonMounted || location.hostname !== 'web.whatsapp.com')
        return;
    const parent = document.body || document.documentElement;
    if (!parent)
        return;
    waButtonMounted = true;
    const host = document.createElement('div');
    host.id = WA_BUTTON_ID;
    const fab = document.createElement('button');
    fab.type = 'button';
    fab.setAttribute('aria-label', 'WhatsApp privacy');
    fab.title = 'WhatsApp privacy';
    fab.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const panel = document.createElement('div');
    panel.hidden = true;
    panel.innerHTML = `<p class="ambaser-wa-title">Privacy</p>
    <div class="ambaser-wa-row"><span>Blur chats</span><div role="group" aria-label="Blur chats">
      <button type="button" data-which="chat" data-on="off">Off</button>
      <button type="button" data-which="chat" data-on="on">On</button>
    </div></div>
    <div class="ambaser-wa-row" data-names-row><span>Show names</span><div role="group" aria-label="Show names while chats are blurred">
      <button type="button" data-which="names" data-on="off">Off</button>
      <button type="button" data-which="names" data-on="on">On</button>
    </div></div>
    <div class="ambaser-wa-row"><span>Blur profiles</span><div role="group" aria-label="Blur profiles">
      <button type="button" data-which="profile" data-on="off">Off</button>
      <button type="button" data-which="profile" data-on="on">On</button>
    </div></div>`;
    host.append(fab, panel);
    let state = { chat: false, profile: false, names: false, ...placeWaButtonOnPage(20, 96) };
    let open = false;
    let drag = null;
    const markBlur = () => {
        document.documentElement.toggleAttribute('data-ambaser-blur-chat', state.chat);
        document.documentElement.toggleAttribute('data-ambaser-blur-profile', state.profile);
        document.documentElement.toggleAttribute('data-ambaser-show-names', state.names);
    };
    const paint = () => {
        markBlur();
        const live = state.chat || state.profile;
        host.style.cssText = `position:fixed;z-index:2147483647;right:${state.right}px;bottom:${state.bottom}px;width:${WA_BUTTON_SIZE}px;height:${WA_BUTTON_SIZE}px;display:block;overflow:visible;margin:0;padding:0;border:0;background:transparent;pointer-events:none`;
        const fill = live ? '#047651' : '#1c1e22';
        const ring = live ? '#8fdcb8' : '#f5f5f7';
        fab.style.cssText = `position:absolute;inset:0;width:${WA_BUTTON_SIZE}px;height:${WA_BUTTON_SIZE}px;display:grid;place-items:center;margin:0;padding:0;border-radius:50%;border:2px solid ${ring} !important;background:${fill} !important;color:#f5f5f7 !important;box-shadow:0 8px 24px rgba(0,0,0,.45);cursor:pointer !important;pointer-events:auto;touch-action:none`;
        fab.setAttribute('aria-expanded', String(open));
        panel.style.cssText = `position:absolute;right:0;bottom:52px;width:232px;box-sizing:border-box;padding:12px;border-radius:14px;border:1px solid rgba(0,0,0,.12);background:#fbfbfd;color:#1d1d1f;box-shadow:0 12px 40px rgba(0,0,0,.28);font:13px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;pointer-events:auto;display:${open ? 'block' : 'none'}`;
        const title = panel.querySelector('p');
        if (title)
            title.style.cssText = 'margin:0 0 4px;font-size:12px;font-weight:600;color:#4f5058';
        for (const row of panel.querySelectorAll('.ambaser-wa-row'))
            row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px';
        // Names only matter while the chats are blurred.
        const namesRow = panel.querySelector('[data-names-row]');
        if (namesRow)
            namesRow.style.opacity = state.chat ? '1' : '.45';
        for (const group of panel.querySelectorAll('[role="group"]'))
            group.style.cssText = 'display:flex;padding:2px;border-radius:9px;background:rgba(0,0,0,.06)';
        for (const button of panel.querySelectorAll('button')) {
            const which = button.dataset.which;
            const pressed = (button.dataset.on === 'on') === state[which];
            button.setAttribute('aria-pressed', String(pressed));
            button.style.cssText = `width:48px;height:24px;margin:0;padding:0;border:0;border-radius:7px;font:inherit;font-size:12px;cursor:pointer;background:${pressed ? '#fff' : 'transparent'};color:${pressed ? '#1d1d1f' : '#4f5058'};font-weight:${pressed ? 600 : 400}`;
        }
    };
    const setOpen = (next) => {
        open = next;
        panel.hidden = !open;
        paint();
        if (!open)
            return;
        const rect = panel.getBoundingClientRect();
        if (rect.top < 8)
            panel.style.top = '52px';
        if (rect.left < 8) {
            panel.style.left = '0';
            panel.style.right = 'auto';
        }
    };
    const apply = (value) => {
        if (typeof value !== 'object' || value === null)
            return;
        const row = value;
        if (typeof row.chat !== 'boolean' || typeof row.profile !== 'boolean')
            return;
        state = { chat: row.chat, profile: row.profile, names: row.names === true, ...placeWaButtonOnPage(row.right, row.bottom) };
        paint();
    };
    fab.addEventListener('pointerdown', (event) => {
        if (event.button !== 0)
            return;
        event.preventDefault();
        event.stopPropagation();
        drag = { x: event.clientX, y: event.clientY, right: state.right, bottom: state.bottom, moved: false };
        fab.setPointerCapture(event.pointerId);
    });
    fab.addEventListener('pointermove', (event) => {
        if (!drag)
            return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 4)
            return;
        drag.moved = true;
        state = { ...state, ...placeWaButtonOnPage(drag.right - dx, drag.bottom - dy) };
        paint();
    });
    fab.addEventListener('pointerup', (event) => {
        if (!drag)
            return;
        event.stopPropagation();
        const moved = drag.moved;
        drag = null;
        if (moved)
            electron_1.ipcRenderer.send('wa:privacy-place', state.right, state.bottom);
        else
            setOpen(!open);
    });
    fab.addEventListener('pointercancel', () => (drag = null));
    panel.addEventListener('click', (event) => {
        event.stopPropagation();
        const button = event.target;
        if (!(button instanceof HTMLButtonElement))
            return;
        const which = button.dataset.which;
        if (which !== 'chat' && which !== 'profile' && which !== 'names')
            return;
        const on = button.dataset.on === 'on';
        state = { ...state, [which]: on };
        paint();
        electron_1.ipcRenderer.send('wa:privacy-toggle', which, on);
    });
    window.addEventListener('pointerdown', (event) => {
        if (open && !host.contains(event.target))
            setOpen(false);
    }, true);
    window.addEventListener('keydown', (event) => {
        if (open && event.key === 'Escape')
            setOpen(false);
    });
    window.addEventListener('resize', () => {
        const spot = placeWaButtonOnPage(state.right, state.bottom);
        if (spot.right === state.right && spot.bottom === state.bottom)
            return;
        state = { ...state, ...spot };
        paint();
        electron_1.ipcRenderer.send('wa:privacy-place', spot.right, spot.bottom);
    });
    electron_1.ipcRenderer.on('wa:privacy-state', (_event, value) => apply(value));
    try {
        apply(electron_1.ipcRenderer.sendSync('wa:privacy-state'));
    }
    catch (err) {
        console.error(`whatsapp privacy button: ${err.message}`);
    }
    paint();
    parent.append(host);
    new MutationObserver(() => {
        const home = document.body || document.documentElement;
        if (home && !host.isConnected)
            home.append(host);
    }).observe(parent, { childList: true });
}
// Marks the message bubble under the pointer, which the blur leaves readable. The bubble is the outermost
// box with its own background that is narrower than the message line.
let waOpenBubble = null;
function openWaBubble(target) {
    let found = null;
    const row = target instanceof Element ? target.closest('#main [data-id]') : null;
    if (row) {
        const limit = row.getBoundingClientRect().width - 20;
        for (let el = target; el && el !== row; el = el.parentElement) {
            if (el.getBoundingClientRect().width < limit && getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)')
                found = el;
        }
    }
    if (found === waOpenBubble)
        return;
    waOpenBubble?.removeAttribute('data-ambaser-open');
    found?.setAttribute('data-ambaser-open', '');
    waOpenBubble = found;
}
// Marks the names that "Show names" leaves readable: the title of each chat card, the open chat's name,
// and the sender line of a group message. WhatsApp gives none of them a stable name, so they are found
// by where they sit. Only marking happens here; the stylesheet decides what is blurred.
const WA_NAME = 'data-ambaser-name';
const WA_TEXT = 'span[dir], span[title]';
let waMarkQueued = false;
function markWaName(el) {
    if (el && !el.hasAttribute(WA_NAME))
        el.setAttribute(WA_NAME, '');
}
// A group message starts with the sender: the first text in the bubble, before the message text and
// outside a quoted reply. Its line is marked whole, so a phone number beside a "~ name" shows too.
function markWaSender(message, text, chatName) {
    // An incoming group message's id reads "false_<group>@g.us_…". Failing that: an incoming message whose
    // sender ("[10:21, 12/20/2026] Budi: ") is not the chat itself, which is a one-to-one chat.
    const sender = /\]\s*(.+?):\s*$/.exec(text.getAttribute('data-pre-plain-text') ?? '')?.[1]?.trim();
    const incoming = message.matches('.message-in') || !!message.querySelector('.message-in');
    const group = /^false_[^_]*@g\.us_/.test(message.getAttribute('data-id') ?? '') || (incoming && !!sender && sender !== chatName);
    if (!group)
        return;
    const first = Array.from(message.querySelectorAll(WA_TEXT)).find((el) => !text.contains(el) && !el.contains(text) && !!(el.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING) && !el.closest('.quoted-mention'));
    if (!first)
        return;
    let line = first;
    while (line.parentElement && line.parentElement !== message && !line.parentElement.contains(text) &&
        !line.parentElement.querySelector('.quoted-mention, img, video, canvas'))
        line = line.parentElement;
    markWaName(line);
}
function markWaNames() {
    waMarkQueued = false;
    for (const row of document.querySelectorAll('#pane-side :is([role="row"], [role="listitem"])')) {
        if (!row.querySelector('[role="row"], [role="listitem"]'))
            markWaName(row.querySelector(WA_TEXT)); // the title comes first
    }
    const title = document.querySelector('#main header')?.querySelector(WA_TEXT);
    markWaName(title);
    const chatName = title?.textContent?.trim() ?? '';
    for (const text of document.querySelectorAll('#main [data-pre-plain-text]')) {
        const message = text.closest('[data-id]');
        if (message)
            markWaSender(message, text, chatName);
    }
}
if (location.hostname === 'web.whatsapp.com') {
    // Once per frame at most: WhatsApp changes the page all the time.
    new MutationObserver(() => {
        if (waMarkQueued)
            return;
        waMarkQueued = true;
        requestAnimationFrame(markWaNames);
    }).observe(document, { childList: true, subtree: true });
    document.addEventListener('mouseover', (event) => openWaBubble(event.target), true);
    document.documentElement?.addEventListener('mouseleave', () => openWaBubble(null));
    window.addEventListener('blur', () => openWaBubble(null));
}
mountWaButton();
document.addEventListener('DOMContentLoaded', mountWaButton);
window.addEventListener('pageshow', mountWaButton);
// Picture-in-picture's "back to tab" button only closes the small window; the browser has to come back by
// itself. Its close button pauses the video, which tells the two apart.
document.addEventListener('leavepictureinpicture', (event) => {
    const video = event.target;
    if (!document.hidden || !(video instanceof HTMLVideoElement))
        return;
    setTimeout(() => {
        if (video.isConnected && !video.paused)
            electron_1.ipcRenderer.send('pip:back');
    }, 300);
}, true);
