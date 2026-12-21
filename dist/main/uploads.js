"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isManagedDevice = isManagedDevice;
exports.guardUploads = guardUploads;
// On a laptop enrolled in MDM, web pages may only be sent pictures. The file picker, drag and drop, paste
// and the File System Access picker all go through a guard put into every frame of every web page.
// It lives in the page, so a page that tries hard can get past it; it stops honest mistakes, not attacks.
const node_child_process_1 = require("node:child_process");
const electron_1 = require("electron");
const uploads_1 = require("../shared/uploads");
// AMBASER_MDM=1 or 0 overrides the check, to try the guard on an unmanaged Mac (or to turn it off).
function detect() {
    const forced = process.env.AMBASER_MDM;
    if (forced === '1' || forced === '0')
        return Promise.resolve(forced === '1');
    if (process.platform !== 'darwin')
        return Promise.resolve(false); // shortcut: macOS only for now
    return new Promise((resolve) => {
        (0, node_child_process_1.execFile)('/usr/bin/profiles', ['status', '-type', 'enrollment'], { timeout: 5000 }, (err, stdout) => {
            if (err)
                console.error(`mdm check: ${err.message}`);
            resolve(!err && (0, uploads_1.isMdmEnrolled)(String(stdout)));
        });
    });
}
let managed = null;
function isManagedDevice() {
    managed ??= detect();
    return managed;
}
const MESSAGE = 'This laptop is managed by your company (MDM): only pictures can be uploaded.';
// Runs in the page's own world, so it may only use what it is given.
function pageGuard(isImage, message) {
    const key = Symbol.for('ambaser.uploads');
    const marked = window;
    if (marked[key])
        return;
    Object.defineProperty(window, key, { value: true });
    const allImages = (files) => !files || Array.from(files).every((f) => isImage(f.name, f.type));
    let toast = null;
    let hide;
    const say = () => {
        if (window !== window.top) {
            // A small iframe would cut the note off; the top frame shows it.
            try {
                window.top[Symbol.for('ambaser.uploads.say')]?.();
                return;
            }
            catch { /* another site's frame: show it here */ }
        }
        if (!toast) {
            toast = document.createElement('div');
            toast.setAttribute('role', 'alert');
            toast.style.cssText = 'all:initial;position:fixed;left:50%;bottom:24px;transform:translateX(-50%);max-width:min(480px,calc(100vw - 32px));box-sizing:border-box;padding:10px 16px;border-radius:10px;background:#1c1e22;color:#f5f5f7;font:13px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35);z-index:2147483647;pointer-events:none';
            toast.textContent = message;
        }
        (document.body || document.documentElement).append(toast);
        clearTimeout(hide);
        hide = setTimeout(() => toast?.remove(), 4000);
    };
    Object.defineProperty(window, Symbol.for('ambaser.uploads.say'), { value: say });
    const isFileInput = (node) => node instanceof HTMLInputElement && node.type === 'file';
    const stop = (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
        say();
    };
    // The picker shows only pictures (the user can still switch to all files, which the checks below catch).
    window.addEventListener('click', (event) => {
        const input = event.composedPath()[0];
        if (!isFileInput(input))
            return;
        const accept = input.accept.split(',').map((t) => t.trim()).filter(Boolean);
        if (!accept.length || !accept.every((t) => /^image\//i.test(t) && !/svg/i.test(t)))
            input.accept = 'image/*';
    }, true);
    // A chosen file that is not a picture is taken back before the page hears of it.
    const files = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'files');
    const chosen = (input) => (files?.get ? files.get.call(input) : input.files);
    const refused = new WeakSet(); // its "change" still follows the refused "input"
    for (const type of ['input', 'change']) {
        window.addEventListener(type, (event) => {
            const input = event.composedPath()[0];
            if (!isFileInput(input))
                return;
            if (allImages(chosen(input))) {
                if (type === 'change' && refused.delete(input))
                    event.stopImmediatePropagation();
                return;
            }
            input.value = '';
            if (type === 'input')
                refused.add(input);
            stop(event);
        }, true);
    }
    // Inside a shadow root those events do not reach the window; reading the files still comes through here.
    if (files?.get) {
        Object.defineProperty(HTMLInputElement.prototype, 'files', {
            ...files,
            get() {
                if (this.type === 'file' && !allImages(chosen(this))) {
                    this.value = '';
                    say();
                }
                return chosen(this);
            },
        });
    }
    window.addEventListener('drop', (event) => {
        if (!allImages(event.dataTransfer?.files))
            stop(event);
    }, true);
    window.addEventListener('paste', (event) => {
        if (!allImages(event.clipboardData?.files))
            stop(event);
    }, true);
    const picker = window;
    const refuse = () => {
        say();
        return new DOMException(message, 'AbortError');
    };
    const open = picker.showOpenFilePicker;
    if (open) {
        picker.showOpenFilePicker = async function (options = {}) {
            const handles = await open.call(this, { ...options, excludeAcceptAllOption: true, types: [{ description: 'Pictures', accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.heic', '.heif', '.avif', '.bmp', '.tif', '.tiff'] } }] });
            for (const handle of handles) {
                const file = await handle.getFile();
                if (!isImage(file.name, file.type))
                    throw refuse();
            }
            return handles;
        };
    }
    if (picker.showDirectoryPicker)
        picker.showDirectoryPicker = () => Promise.reject(refuse());
}
const SCRIPT = `(${pageGuard.toString()})(${uploads_1.isImageUpload.toString()}, ${JSON.stringify(MESSAGE)})`;
// Web pages only: our own pages (the browser's bar, settings) may still take any file.
function guardFrame(frame) {
    if (!frame || frame.isDestroyed() || !/^(https?|about|blob|data):/.test(frame.url))
        return;
    void frame.executeJavaScript(SCRIPT).catch(() => { }); // the frame may be gone already
}
function guardUploads(wc) {
    void isManagedDevice().then((limited) => {
        if (!limited || wc.isDestroyed())
            return;
        const byId = (pid, rid) => electron_1.webFrameMain.fromId(pid, rid);
        // At commit, so it is in place before the page's scripts; again at load in case that was too early.
        wc.on('did-frame-navigate', (_event, _url, _code, _status, _main, pid, rid) => guardFrame(byId(pid, rid)));
        wc.on('did-frame-finish-load', (_event, _main, pid, rid) => guardFrame(byId(pid, rid)));
        wc.on('dom-ready', () => guardFrame(wc.mainFrame));
        for (const frame of wc.mainFrame.framesInSubtree)
            guardFrame(frame); // a page already open
    });
}
