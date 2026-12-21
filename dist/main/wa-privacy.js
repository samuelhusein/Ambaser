"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.refreshWaPrivacy = refreshWaPrivacy;
exports.listenWaPrivacy = listenWaPrivacy;
exports.chooseWaPrivacy = chooseWaPrivacy;
exports.toggleWaPrivacy = toggleWaPrivacy;
exports.watchWaPrivacy = watchWaPrivacy;
// Applies the WhatsApp privacy blur to an open page, and removes it when the page leaves or the setting changes.
// The page's own floating button talks on the channels below. Only web.whatsapp.com may use them.
const electron_1 = require("electron");
const wa_privacy_1 = require("../shared/wa-privacy");
const store_1 = require("./store");
const inserted = new WeakMap();
const queued = new WeakMap();
const epoch = new WeakMap();
function panelState() {
    const spot = store_1.store.waButton();
    return { chat: store_1.store.waBlurChat(), profile: store_1.store.waBlurProfile(), names: store_1.store.waShowNames(), right: spot?.right ?? null, bottom: spot?.bottom ?? null };
}
// The blur follows two attributes on <html>. Writing them here means a toggle applies even when the
// page's own button has not caught the message yet, and nothing in the stylesheet has to be replaced.
function showBlur(wc) {
    if (wc.isDestroyed() || !(0, wa_privacy_1.isWhatsApp)(wc.getURL()))
        return;
    const chat = store_1.store.waBlurChat();
    const profile = store_1.store.waBlurProfile();
    const names = store_1.store.waShowNames();
    void wc.executeJavaScript(`(() => { const root = document.documentElement; if (!root) return;` +
        `root.toggleAttribute('data-ambaser-blur-chat', ${chat});` +
        `root.toggleAttribute('data-ambaser-blur-profile', ${profile});` +
        `root.toggleAttribute('${wa_privacy_1.WA_NAMES_ATTR}', ${names}); })()`).catch(() => { });
}
function publish(wc) {
    const state = panelState();
    const targets = wc ? [wc] : electron_1.webContents.getAllWebContents();
    for (const page of targets) {
        if (page.isDestroyed() || !(0, wa_privacy_1.isWhatsApp)(page.getURL()))
            continue;
        showBlur(page);
        page.send('wa:privacy-state', state);
    }
}
// The sheet is inserted once per page. On and off are attributes on <html>, changed by the button.
async function applyOnce(wc) {
    const gen = epoch.get(wc) ?? 0;
    if (wc.isDestroyed() || !(0, wa_privacy_1.isWhatsApp)(wc.getURL()))
        return;
    if (inserted.has(wc)) {
        publish(wc);
        return;
    }
    const key = await wc.insertCSS(`${(0, wa_privacy_1.waButtonCss)()}${(0, wa_privacy_1.waPrivacyCss)()}`, { cssOrigin: 'user' });
    if (wc.isDestroyed() || (epoch.get(wc) ?? 0) !== gen) {
        if (!wc.isDestroyed())
            void wc.removeInsertedCSS(key).catch(() => { });
        return;
    }
    inserted.set(wc, key);
    publish(wc);
}
function applyWaPrivacy(wc) {
    const run = (queued.get(wc) ?? Promise.resolve()).then(() => applyOnce(wc));
    queued.set(wc, run.then(() => { }, () => { }));
    return run;
}
function refreshWaPrivacy() {
    for (const wc of electron_1.webContents.getAllWebContents()) {
        if (!wc.isDestroyed() && (0, wa_privacy_1.isWhatsApp)(wc.getURL()))
            publish(wc);
    }
}
function fromWhatsApp(event) {
    const frame = event.senderFrame;
    return !!frame && frame === event.sender.mainFrame && (0, wa_privacy_1.isWhatsApp)(frame.url);
}
let changed = () => { };
// The browser chrome is told after a change, so Settings shows the same choice.
function listenWaPrivacy(onChange) {
    changed = onChange;
}
function chooseWaPrivacy(which, on) {
    if ((which !== 'chat' && which !== 'profile' && which !== 'names') || typeof on !== 'boolean')
        return;
    if (which === 'chat') {
        if (on === store_1.store.waBlurChat())
            return;
        store_1.store.setWaBlurChat(on);
    }
    else if (which === 'names') {
        if (on === store_1.store.waShowNames())
            return;
        store_1.store.setWaShowNames(on);
    }
    else {
        if (on === store_1.store.waBlurProfile())
            return;
        store_1.store.setWaBlurProfile(on);
    }
    refreshWaPrivacy();
    changed();
}
// The shortcut hides everything unless everything is already hidden, so one press is always safe
// when someone is looking.
function toggleWaPrivacy() {
    const on = !(store_1.store.waBlurChat() && store_1.store.waBlurProfile());
    chooseWaPrivacy('chat', on);
    chooseWaPrivacy('profile', on);
}
function keepButton(right, bottom) {
    if (typeof right !== 'number' || typeof bottom !== 'number' || !Number.isFinite(right) || !Number.isFinite(bottom))
        return;
    if (right < 0 || bottom < 0 || right > 10000 || bottom > 10000)
        return;
    const saved = store_1.store.waButton();
    if (saved && saved.right === right && saved.bottom === bottom)
        return;
    store_1.store.setWaButton({ right, bottom });
    publish();
}
// Every page, including one WhatsApp opens as a popup. Other sites get nothing.
function watchWaPrivacy() {
    electron_1.ipcMain.on('wa:privacy-state', (event) => {
        event.returnValue = fromWhatsApp(event) ? panelState() : null;
    });
    electron_1.ipcMain.on('wa:privacy-toggle', (event, which, on) => {
        if (fromWhatsApp(event))
            chooseWaPrivacy(which, on);
    });
    electron_1.ipcMain.on('wa:privacy-place', (event, right, bottom) => {
        if (fromWhatsApp(event))
            keepButton(right, bottom);
    });
    electron_1.app.on('web-contents-created', (_event, wc) => {
        wc.on('dom-ready', () => void applyWaPrivacy(wc));
        // Navigation already drops the sheet. Forget the key and wait for dom-ready: inserting during
        // the navigation itself can land on the document that is going away, and the new page then
        // keeps a key for CSS it never received until it is loaded again.
        wc.on('did-navigate', () => {
            epoch.set(wc, (epoch.get(wc) ?? 0) + 1);
            inserted.delete(wc);
        });
    });
}
