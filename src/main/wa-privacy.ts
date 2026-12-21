// Applies the WhatsApp privacy blur to an open page, and removes it when the page leaves or the setting changes.
// The page's own floating button talks on the channels below. Only web.whatsapp.com may use them.
import { app, ipcMain, IpcMainEvent, WebContents, webContents } from 'electron';
import { isWhatsApp, WA_NAMES_ATTR, waButtonCss, waPrivacyCss } from '../shared/wa-privacy';
import { store } from './store';

const inserted = new WeakMap<WebContents, string>();
const queued = new WeakMap<WebContents, Promise<void>>();
const epoch = new WeakMap<WebContents, number>();

export interface WaPanelState {
  chat: boolean;
  profile: boolean;
  names: boolean; // chat and sender names stay readable under the chat blur
  right: number | null; // null until the user drags the button
  bottom: number | null;
}

function panelState(): WaPanelState {
  const spot = store.waButton();
  return { chat: store.waBlurChat(), profile: store.waBlurProfile(), names: store.waShowNames(), right: spot?.right ?? null, bottom: spot?.bottom ?? null };
}

// The blur follows two attributes on <html>. Writing them here means a toggle applies even when the
// page's own button has not caught the message yet, and nothing in the stylesheet has to be replaced.
function showBlur(wc: WebContents): void {
  if (wc.isDestroyed() || !isWhatsApp(wc.getURL())) return;
  const chat = store.waBlurChat();
  const profile = store.waBlurProfile();
  const names = store.waShowNames();
  void wc.executeJavaScript(
    `(() => { const root = document.documentElement; if (!root) return;` +
    `root.toggleAttribute('data-ambaser-blur-chat', ${chat});` +
    `root.toggleAttribute('data-ambaser-blur-profile', ${profile});` +
    `root.toggleAttribute('${WA_NAMES_ATTR}', ${names}); })()`,
  ).catch(() => {});
}

function publish(wc?: WebContents): void {
  const state = panelState();
  const targets = wc ? [wc] : webContents.getAllWebContents();
  for (const page of targets) {
    if (page.isDestroyed() || !isWhatsApp(page.getURL())) continue;
    showBlur(page);
    page.send('wa:privacy-state', state);
  }
}

// The sheet is inserted once per page. On and off are attributes on <html>, changed by the button.
async function applyOnce(wc: WebContents): Promise<void> {
  const gen = epoch.get(wc) ?? 0;
  if (wc.isDestroyed() || !isWhatsApp(wc.getURL())) return;
  if (inserted.has(wc)) {
    publish(wc);
    return;
  }
  const key = await wc.insertCSS(`${waButtonCss()}${waPrivacyCss()}`, { cssOrigin: 'user' });
  if (wc.isDestroyed() || (epoch.get(wc) ?? 0) !== gen) {
    if (!wc.isDestroyed()) void wc.removeInsertedCSS(key).catch(() => {});
    return;
  }
  inserted.set(wc, key);
  publish(wc);
}

function applyWaPrivacy(wc: WebContents): Promise<void> {
  const run = (queued.get(wc) ?? Promise.resolve()).then(() => applyOnce(wc));
  queued.set(wc, run.then(() => {}, () => {}));
  return run;
}

export function refreshWaPrivacy(): void {
  for (const wc of webContents.getAllWebContents()) {
    if (!wc.isDestroyed() && isWhatsApp(wc.getURL())) publish(wc);
  }
}

function fromWhatsApp(event: IpcMainEvent): boolean {
  const frame = event.senderFrame;
  return !!frame && frame === event.sender.mainFrame && isWhatsApp(frame.url);
}

let changed = (): void => {};

// The browser chrome is told after a change, so Settings shows the same choice.
export function listenWaPrivacy(onChange: () => void): void {
  changed = onChange;
}

export function chooseWaPrivacy(which: unknown, on: unknown): void {
  if ((which !== 'chat' && which !== 'profile' && which !== 'names') || typeof on !== 'boolean') return;
  if (which === 'chat') {
    if (on === store.waBlurChat()) return;
    store.setWaBlurChat(on);
  } else if (which === 'names') {
    if (on === store.waShowNames()) return;
    store.setWaShowNames(on);
  } else {
    if (on === store.waBlurProfile()) return;
    store.setWaBlurProfile(on);
  }
  refreshWaPrivacy();
  changed();
}

// The shortcut hides everything unless everything is already hidden, so one press is always safe
// when someone is looking.
export function toggleWaPrivacy(): void {
  const on = !(store.waBlurChat() && store.waBlurProfile());
  chooseWaPrivacy('chat', on);
  chooseWaPrivacy('profile', on);
}

function keepButton(right: unknown, bottom: unknown): void {
  if (typeof right !== 'number' || typeof bottom !== 'number' || !Number.isFinite(right) || !Number.isFinite(bottom)) return;
  if (right < 0 || bottom < 0 || right > 10000 || bottom > 10000) return;
  const saved = store.waButton();
  if (saved && saved.right === right && saved.bottom === bottom) return;
  store.setWaButton({ right, bottom });
  publish();
}

// Every page, including one WhatsApp opens as a popup. Other sites get nothing.
export function watchWaPrivacy(): void {
  ipcMain.on('wa:privacy-state', (event) => {
    event.returnValue = fromWhatsApp(event) ? panelState() : null;
  });
  ipcMain.on('wa:privacy-toggle', (event, which, on) => {
    if (fromWhatsApp(event)) chooseWaPrivacy(which, on);
  });
  ipcMain.on('wa:privacy-place', (event, right, bottom) => {
    if (fromWhatsApp(event)) keepButton(right, bottom);
  });
  app.on('web-contents-created', (_event, wc) => {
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
