"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mountWaButton = mountWaButton;
// The lock button on WhatsApp Web. It is a normal element with its place set on the element itself,
// because a shadow tree styled before the page exists was never showing up.
const electron_1 = require("electron");
const wa_privacy_1 = require("../shared/wa-privacy");
let mounted = false;
function readState(value) {
    if (typeof value !== 'object' || value === null)
        return null;
    const row = value;
    if (typeof row.chat !== 'boolean' || typeof row.profile !== 'boolean')
        return null;
    const spot = (0, wa_privacy_1.placeWaButton)(row.right, row.bottom, window.innerWidth, window.innerHeight);
    return { chat: row.chat, profile: row.profile, right: spot.right, bottom: spot.bottom };
}
function mountWaButton() {
    if (mounted || document.getElementById(wa_privacy_1.WA_BUTTON_ID)) {
        mounted = true;
        return;
    }
    const parent = document.body || document.documentElement;
    if (!parent)
        return;
    const host = document.createElement('div');
    host.id = wa_privacy_1.WA_BUTTON_ID;
    const fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'ambaser-wa-fab';
    fab.setAttribute('aria-label', 'WhatsApp privacy');
    fab.title = 'WhatsApp privacy';
    fab.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const panel = document.createElement('div');
    panel.className = 'ambaser-wa-panel';
    panel.hidden = true;
    panel.innerHTML = `<p class="ambaser-wa-title">Privacy</p>
    <div class="ambaser-wa-row"><span>Blur chats</span><div class="ambaser-wa-segments" role="group" aria-label="Blur chats">
      <button type="button" data-which="chat" data-on="off">Off</button>
      <button type="button" data-which="chat" data-on="on">On</button>
    </div></div>
    <div class="ambaser-wa-row"><span>Blur profiles</span><div class="ambaser-wa-segments" role="group" aria-label="Blur profiles">
      <button type="button" data-which="profile" data-on="off">Off</button>
      <button type="button" data-which="profile" data-on="on">On</button>
    </div></div>`;
    host.append(fab, panel);
    const fallback = (0, wa_privacy_1.placeWaButton)(wa_privacy_1.WA_BUTTON_DEFAULT.right, wa_privacy_1.WA_BUTTON_DEFAULT.bottom, window.innerWidth || 1200, window.innerHeight || 800);
    let state = { chat: true, profile: true, ...fallback };
    let open = false;
    let drag = null;
    function paint() {
        const live = state.chat || state.profile;
        host.style.cssText = [
            'position:fixed',
            'z-index:2147483647',
            `right:${state.right}px`,
            `bottom:${state.bottom}px`,
            `width:${wa_privacy_1.WA_BUTTON_SIZE}px`,
            `height:${wa_privacy_1.WA_BUTTON_SIZE}px`,
            'display:block',
            'overflow:visible',
            'margin:0',
            'padding:0',
            'border:0',
            'background:transparent',
            'pointer-events:none',
        ].join(';');
        fab.style.cssText = [
            'position:absolute',
            'inset:0',
            `width:${wa_privacy_1.WA_BUTTON_SIZE}px`,
            `height:${wa_privacy_1.WA_BUTTON_SIZE}px`,
            'display:grid',
            'place-items:center',
            'margin:0',
            'padding:0',
            'border-radius:50%',
            'border:1px solid rgba(255,255,255,.35)',
            live ? 'background:#0a66c2' : 'background:#ffffff',
            live ? 'color:#ffffff' : 'color:#0a66c2',
            'box-shadow:0 8px 24px rgba(0,0,0,.4)',
            'cursor:grab',
            'pointer-events:auto',
            'touch-action:none',
        ].join(';');
        fab.setAttribute('aria-expanded', String(open));
        panel.style.cssText = [
            'position:absolute',
            'right:0',
            'bottom:52px',
            'width:232px',
            'box-sizing:border-box',
            'padding:12px',
            'border-radius:14px',
            'border:1px solid rgba(0,0,0,.12)',
            'background:#fbfbfd',
            'color:#1d1d1f',
            'box-shadow:0 12px 40px rgba(0,0,0,.28)',
            'font:13px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
            'pointer-events:auto',
            open ? 'display:block' : 'display:none',
        ].join(';');
        for (const row of panel.querySelectorAll('.ambaser-wa-row')) {
            row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px';
        }
        const title = panel.querySelector('.ambaser-wa-title');
        if (title)
            title.style.cssText = 'margin:0 0 4px;font-size:12px;font-weight:600;color:#4f5058';
        for (const group of panel.querySelectorAll('.ambaser-wa-segments')) {
            group.style.cssText = 'display:flex;padding:2px;border-radius:9px;background:rgba(0,0,0,.06)';
        }
        for (const button of panel.querySelectorAll('button')) {
            const on = button.dataset.which === 'chat' ? state.chat : state.profile;
            const pressed = (button.dataset.on === 'on') === on;
            button.setAttribute('aria-pressed', String(pressed));
            button.style.cssText = [
                'width:48px',
                'height:24px',
                'padding:0',
                'border:0',
                'border-radius:7px',
                'font:inherit',
                'font-size:12px',
                'cursor:pointer',
                pressed ? 'background:#fff' : 'background:transparent',
                pressed ? 'color:#1d1d1f' : 'color:#4f5058',
                pressed ? 'font-weight:600' : 'font-weight:400',
            ].join(';');
        }
    }
    function setOpen(next) {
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
    }
    function apply(value) {
        const next = readState(value);
        if (!next)
            return;
        state = next;
        paint();
    }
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
        const spot = (0, wa_privacy_1.placeWaButton)(drag.right - dx, drag.bottom - dy, window.innerWidth, window.innerHeight);
        state = { ...state, ...spot };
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
        if (which !== 'chat' && which !== 'profile')
            return;
        const on = button.dataset.on === 'on';
        state = which === 'chat' ? { ...state, chat: on } : { ...state, profile: on };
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
        const spot = (0, wa_privacy_1.placeWaButton)(state.right, state.bottom, window.innerWidth, window.innerHeight);
        if (spot.right === state.right && spot.bottom === state.bottom)
            return;
        state = { ...state, ...spot };
        paint();
        electron_1.ipcRenderer.send('wa:privacy-place', spot.right, spot.bottom);
    });
    host.addEventListener('contextmenu', (event) => event.preventDefault());
    electron_1.ipcRenderer.on('wa:privacy-state', (_event, value) => apply(value));
    try {
        apply(electron_1.ipcRenderer.sendSync('wa:privacy-state'));
    }
    catch (err) {
        console.error(`whatsapp privacy button: ${err.message}`);
    }
    paint();
    const attach = () => {
        const home = document.body || document.documentElement;
        if (home && !host.isConnected)
            home.append(host);
    };
    attach();
    mounted = true;
    // A direct child of the page. Watching only that level keeps the button in place without
    // following every message WhatsApp adds deeper in the tree.
    const home = document.body || document.documentElement;
    if (home)
        new MutationObserver(attach).observe(home, { childList: true });
}
