"use strict";
// The page talks to main only through window.browser.
const api = window.browser;
const el = {
    tabs: document.getElementById('tabs'),
    newTab: document.getElementById('new-tab'),
    back: document.getElementById('back'),
    forward: document.getElementById('forward'),
    home: document.getElementById('home'),
    pin: document.getElementById('pin'),
    incognitoBadge: document.getElementById('incognito-badge'),
    reload: document.getElementById('reload'),
    address: document.getElementById('address'),
    siteButton: document.getElementById('site-btn'),
    sitePanel: document.getElementById('site-panel'),
    siteHost: document.getElementById('site-host'),
    siteSecurity: document.getElementById('site-security'),
    siteForget: document.getElementById('site-forget'),
    sitePermissions: document.getElementById('site-permissions'),
    siteNote: document.getElementById('site-note'),
    siteReload: document.getElementById('site-reload'),
    favoritesList: document.getElementById('favorites-list'),
    favorites: document.getElementById('favorites'),
    favmenu: document.getElementById('favmenu'),
    favoritesButton: document.getElementById('favorites-btn'),
    dropdown: document.getElementById('dropdown'),
    editor: document.getElementById('group-editor'),
    groupName: document.getElementById('group-name'),
    groupColors: document.getElementById('group-colors'),
    groupIcons: document.getElementById('group-icons'),
    ungroup: document.getElementById('group-ungroup'),
    closeGroup: document.getElementById('group-close'),
    preview: document.getElementById('preview'),
    previewImage: document.getElementById('preview-image'),
    previewTitle: document.getElementById('preview-title'),
    previewUrl: document.getElementById('preview-url'),
    find: document.getElementById('find'),
    downloads: document.getElementById('downloads'),
    downloadsButton: document.getElementById('downloads-btn'),
    findText: document.getElementById('find-text'),
    findCount: document.getElementById('find-count'),
    findPrev: document.getElementById('find-prev'),
    findNext: document.getElementById('find-next'),
    findClose: document.getElementById('find-close'),
    settings: document.getElementById('settings-panel'),
    updateBadge: document.getElementById('update-badge'),
    settingsButton: document.getElementById('settings-btn'),
    settingsForm: document.getElementById('settings-form'),
    settingsClose: document.getElementById('settings-close'),
    settingsStatus: document.getElementById('settings-status'),
    proxyMode: document.getElementById('proxy-mode'),
    proxyServer: document.getElementById('proxy-server'),
    proxyBypass: document.getElementById('proxy-bypass'),
    dnsMode: document.getElementById('dns-mode'),
    dnsUrl: document.getElementById('dns-url'),
    historyButton: document.getElementById('history-btn'),
    panel: document.getElementById('history-panel'),
    historyClear: document.getElementById('history-clear'),
    historyClose: document.getElementById('history-close'),
    historyFilter: document.getElementById('history-filter'),
    historyList: document.getElementById('history-list'),
    historyRange: document.getElementById('history-range'),
    historyFrom: document.getElementById('history-from'),
    historyTo: document.getElementById('history-to'),
    historyFromLabel: document.getElementById('history-from-label'),
    historyToLabel: document.getElementById('history-to-label'),
};
// 24x24 line icons, drawn with the current text colour (see the svg rule in style.css).
// Duplicated from shared/groups.ts, for the same reason as the URL helpers.
const GROUP_COLOR_NAMES = ['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan'];
const ICONS = {
    edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
    more: 'M12 4a1 1 0 1 0 0 2a1 1 0 1 0 0-2M12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2M12 18a1 1 0 1 0 0 2a1 1 0 1 0 0-2',
    zoom: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l4.5 4.5M8 11h6M11 8v6',
    qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2',
    user: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M5 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5',
    back: 'M19 12H5M11 6l-6 6 6 6',
    forward: 'M5 12h14M13 6l6 6-6 6',
    reload: 'M20 12a8 8 0 1 1-2.34-5.66L20 8.5M20 4v4.5h-4.5',
    plus: 'M12 5v14M5 12h14',
    close: 'M6 6l12 12M18 6L6 18',
    clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l3 2',
    search: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M20 20l-4-4',
    globe: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c-5 5-5 13 0 18c5-5 5-13 0-18',
    none: 'M6 18L18 6',
    minus: 'M5 12h14',
    sliders: 'M4 7h10M18 7h2M16 5v4M4 17h2M10 17h10M8 15v4',
    muted: 'M4 9v6h4l5 4V5L8 9zM17 9l4 6M21 9l-4 6',
    sound: 'M4 9v6h4l5 4V5L8 9zM16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11',
    pause: 'M8 5v14M16 5v14',
    folder: 'M3 7h6l2 2h10v10H3z',
    download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
    home: 'M4 11l8-7l8 7M6 10v10h12V10',
    expand: 'M7 17L17 7M9 7h8v8M15 17H7V9',
    star: 'M12 3l2.7 5.6l6.1.8l-4.5 4.2l1.1 6.1L12 16.8l-5.4 2.9l1.1-6.1l-4.5-4.2l6.1-.8z',
    briefcase: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
    lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    unlock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 6.8-1.2',
    book: 'M12 6c-2-1.5-5-1.5-8 0v13c3-1.5 6-1.5 8 0c2-1.5 5-1.5 8 0V6c-3-1.5-6-1.5-8 0zM12 6v13',
    code: 'M8 8l-4 4l4 4M16 8l4 4l-4 4',
    shield: 'M12 3l7 3v5c0 5-3 8.5-7 10c-4-1.5-7-5-7-10V6zM9 12l2 2l4-4',
    incognito: 'M3 12h18M6 12l2-7h8l2 7M7.5 20a2.5 2.5 0 1 0 0-5a2.5 2.5 0 1 0 0 5M16.5 20a2.5 2.5 0 1 0 0-5a2.5 2.5 0 1 0 0 5',
    play: 'M8 5l11 7l-11 7z',
    cart: 'M3 4h2l2.5 11h10L20 7H6M9 19h.01M17 19h.01',
    heart: 'M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.3 12 20 12 20z',
    music: 'M9 17V5l10-2v12M9 17a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M19 15a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0',
    previous: 'M6 5v14M18 5l-9 7l9 7z',
    next: 'M18 5v14M6 5l9 7l-9 7z',
    rewind: 'M11 7l-7 5l7 5zM20 7l-7 5l7 5z',
    fastforward: 'M13 7l7 5l-7 5zM4 7l7 5l-7 5z',
    pip: 'M3 5h18v14H3zM12 12h6v4h-6z',
    split: 'M4 5h16v14H4zM12 5v14',
    memory: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
};
function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.append(path);
    return svg;
}
for (const button of document.querySelectorAll('button[data-icon]')) {
    button.append(icon(button.dataset.icon));
}
if (api.isWindows)
    document.body.classList.add('windows');
if (api.isMac) {
    document.body.classList.add('mac');
    document.getElementById('window-buttons').hidden = false;
    for (const button of document.querySelectorAll('button[data-window]')) {
        // These must not keep the keyboard: after the window comes back, Space would press the button again.
        button.addEventListener('mousedown', (event) => event.preventDefault());
        button.addEventListener('click', () => api.windowAction(button.dataset.window));
    }
}
if (new URLSearchParams(location.search).has('incognito')) {
    el.incognitoBadge.hidden = false;
    document.body.classList.add('incognito');
}
const profileBadge = document.getElementById('profile-badge');
profileBadge.addEventListener('click', () => document.getElementById('profiles-btn').click());
// Duplicated from shared/url.ts: this plain script cannot import at runtime.
const HOME_URL = 'mybrowser://home/';
const isBlank = (url) => url === 'about:blank' || url === HOME_URL;
function removeButton(title, action) {
    const button = document.createElement('button');
    button.className = 'small-btn';
    button.title = title;
    button.append(icon('close'));
    button.addEventListener('click', (event) => {
        event.stopPropagation(); // the row behind has its own click
        action();
    });
    return button;
}
let hoverId = null; // tab under the pointer
let clickedId = null; // no preview again for a tab just clicked, until the pointer moves on
let hoverTimer = 0;
function hidePreview() {
    clearTimeout(hoverTimer);
    hoverId = null;
    if (el.preview.hidden)
        return;
    el.preview.hidden = true;
    resizeChrome();
}
async function showPreview(tab) {
    const image = await api.previewTab(tab.id);
    const row = el.tabs.querySelector(`[data-tab="${tab.id}"]`);
    // The pointer may have moved on, or something else may be open.
    if (hoverId !== tab.id || !row || row.classList.contains('active') || panelOpen() || !el.editor.hidden || items.length)
        return;
    el.previewImage.hidden = !image;
    if (image)
        el.previewImage.src = image;
    el.previewTitle.textContent = tab.title || tab.url;
    el.previewUrl.textContent = isBlank(tab.url) ? '' : tab.url;
    el.preview.hidden = false;
    el.preview.style.left = `${Math.max(8, Math.min(row.getBoundingClientRect().left, window.innerWidth - 264))}px`;
    resizeChrome();
}
function hoverTab(tab) {
    if (hoverId === tab.id || clickedId === tab.id)
        return;
    clickedId = null;
    clearTimeout(hoverTimer);
    hoverId = tab.id;
    // Wait before the first preview; moving along the tabs then switches at once.
    hoverTimer = window.setTimeout(() => void showPreview(tab), el.preview.hidden ? 400 : 0);
}
// The tab strip is rebuilt on every state change. Reusing the same <img> keeps icons from reloading (flicker).
const faviconCache = new Map();
const brokenIcons = new Set();
function favicon(key, src, className) {
    if (brokenIcons.has(src))
        return icon('globe');
    const id = `${key}|${src}`;
    let image = faviconCache.get(id);
    if (!image) {
        const created = document.createElement('img');
        created.className = className;
        created.src = src;
        created.alt = '';
        created.addEventListener('error', () => {
            brokenIcons.add(src);
            faviconCache.delete(id);
            created.replaceWith(icon('globe'));
        });
        faviconCache.set(id, (image = created));
    }
    return image;
}
let stripDrag = null;
let stripState = null; // what the strip shows
let heldStrip = null; // not drawn yet: the strip is not redrawn under a drag
let press = null;
function beginStripDrag(id) {
    const children = [...el.tabs.children];
    const index = children.findIndex((n) => n.dataset.tab === String(id));
    if (index === -1)
        return null;
    const row = children[index];
    const box = row.getBoundingClientRect();
    const pinned = row.classList.contains('pinned');
    const others = children.map((node, i) => ({ node, box: node.getBoundingClientRect(), index: i })).filter((o) => o.index !== index);
    const reach = [box, ...others.filter((o) => o.node.classList.contains('pinned') === pinned).map((o) => o.box)];
    hidePreview();
    el.tabs.classList.add('dragging');
    row.classList.add('dragging');
    return {
        id,
        row,
        box,
        grab: Math.min(Math.max(press?.id === id ? press.grab : box.width / 2, 0), box.width),
        index,
        others,
        min: Math.min(...reach.map((b) => b.left)),
        max: Math.max(...reach.map((b) => b.right)),
        step: box.width + (parseFloat(getComputedStyle(el.tabs).columnGap) || 0),
        at: index,
        drop: null,
        settling: false,
    };
}
function moveStripDrag(drag, x) {
    const { box } = drag;
    const left = Math.min(Math.max(x - drag.grab, drag.min), drag.max - box.width);
    drag.row.style.transform = `translateX(${left - box.left}px)`;
    const center = left + box.width / 2;
    // As in Chrome, the others slide over as soon as its middle passes theirs. Next to grouped tabs it joins their group.
    let at = drag.index; // where it goes among the others
    for (const other of drag.others) {
        const mid = other.box.left + other.box.width / 2;
        const before = other.index < drag.index;
        const passed = before ? center <= mid : center >= mid; // held against either end, it is level with the last one
        other.node.style.transform = passed ? `translateX(${before ? drag.step : -drag.step}px)` : '';
        if (passed)
            at += before ? -1 : 1;
    }
    drag.at = at;
    drag.drop = placeDrop(drag, at, stripState?.tabs ?? []);
}
// Before the tab it ends up in front of, which puts it in that tab's group; else after the one before it.
function placeDrop(drag, at, tabs) {
    if (at === drag.index)
        return null;
    const next = drag.others[at]?.node;
    const prev = drag.others[at - 1]?.node;
    if (next?.dataset.tab)
        return { kind: 'before', tabId: Number(next.dataset.tab) };
    if (prev?.dataset.tab)
        return { kind: 'after', tabId: Number(prev.dataset.tab) };
    const first = tabs.find((t) => String(t.groupId) === next?.dataset.group); // a group's name stands for its first tab
    return first ? { kind: 'before', tabId: first.id } : null;
}
function endStripDrag(dropped) {
    const drag = stripDrag;
    if (!drag || drag.settling)
        return;
    if (!dropped)
        return finishStripDrag(false);
    // As in Chrome, it slides into its place before the strip takes the new order.
    drag.settling = true;
    const { box, others, index, at } = drag;
    const left = at > index ? others[at - 1].box.right - box.width : at < index ? others[at].box.left : box.left;
    drag.row.style.transition = 'transform 0.15s ease';
    drag.row.style.transform = `translateX(${left - box.left}px)`;
    setTimeout(() => {
        if (stripDrag !== drag)
            return;
        if (drag.drop)
            api.dropTab(drag.id, drag.drop);
        finishStripDrag(!!drag.drop);
    }, 150);
}
function finishStripDrag(dropped) {
    stripDrag = null;
    el.tabs.classList.remove('dragging');
    if (dropped) {
        // The strip stays as it is until main sends the new order, or for a moment when nothing changes.
        if (!heldStrip && stripState)
            heldStrip = { state: stripState, switched: false };
        setTimeout(() => {
            if (!stripDrag && heldStrip)
                drawStrip(heldStrip.state, heldStrip.switched);
        }, 300);
        return;
    }
    for (const node of el.tabs.children) {
        node.style.transform = '';
        node.style.transition = '';
        node.classList.remove('dragging');
    }
    if (heldStrip)
        drawStrip(heldStrip.state, heldStrip.switched);
}
function drawStrip(state, switched) {
    heldStrip = null;
    stripState = state;
    el.tabs.replaceChildren(...tabStrip(state));
    markTabEdges();
    if (switched)
        revealActiveTab();
}
api.onTabDrag((event) => {
    if (event.phase === 'over') {
        if (stripDrag?.id !== event.id) {
            endStripDrag(false);
            stripDrag = beginStripDrag(event.id); // null until the strip shows a tab that just came in
        }
        if (stripDrag)
            moveStripDrag(stripDrag, event.x ?? 0);
    }
    else
        endStripDrag(event.phase === 'end');
});
// Past a few pixels a press on a tab is a drag. The strip then holds the pointer, also outside the window.
window.addEventListener('pointermove', (event) => {
    if (!press || event.pointerId !== press.pointer)
        return;
    if (!press.dragging) {
        if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < 6)
            return;
        press.dragging = true;
        try {
            el.tabs.setPointerCapture(event.pointerId);
        }
        catch {
            // the pointer is already gone; its release ends the drag
        }
        api.dragTab(press.id, 'start', event.screenX, event.screenY);
    }
    else
        api.dragTab(press.id, 'move', event.screenX, event.screenY);
});
const releaseTab = (event) => {
    if (!press || event.pointerId !== press.pointer)
        return;
    const { id, dragging } = press;
    press = null;
    if (dragging)
        api.dragTab(id, 'end', event.screenX, event.screenY);
};
window.addEventListener('pointerup', releaseTab);
window.addEventListener('pointercancel', releaseTab);
el.tabs.addEventListener('lostpointercapture', releaseTab);
function badge(count) {
    return span('unread', count > 99 ? '99+' : String(count));
}
function tabElement(tab, active) {
    const row = document.createElement('div');
    row.className = (active ? 'tab active' : 'tab') + (tab.sleeping ? ' sleeping' : '') + (tab.split ? ' split' : '') + (tab.pinned ? ' pinned' : '');
    row.dataset.tab = String(tab.id);
    // The active tab is already on screen, so it gets no preview.
    row.addEventListener('mouseenter', () => (active ? hidePreview() : hoverTab(tab)));
    row.addEventListener('mouseleave', () => {
        clickedId = null;
        hidePreview();
    });
    row.addEventListener('mousedown', () => {
        clickedId = tab.id;
        hidePreview();
    });
    row.addEventListener('contextmenu', () => api.tabMenu(tab.id));
    row.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || event.target.closest('button'))
            return; // not its close button
        press = { id: tab.id, x: event.clientX, y: event.clientY, pointer: event.pointerId, grab: event.clientX - row.getBoundingClientRect().left, dragging: false };
    });
    row.addEventListener('click', () => {
        if (tab.id === settingsTab)
            return void openSettings(); // its panel may have been closed by something else
        closePanel();
        api.activateTab(tab.id);
    });
    if (tab.loading) {
        const spinner = document.createElement('span');
        spinner.className = 'tab-spinner';
        row.append(spinner);
    }
    else if (tab.favicon) {
        row.append(favicon(`tab${tab.id}`, tab.favicon, 'tab-favicon'));
    }
    else {
        row.append(icon('globe'));
    }
    const title = document.createElement('span');
    title.className = 'tab-title';
    // The badge shows the count, so the title does not repeat it.
    title.textContent = (tab.unread ? tab.title.replace(/^\(\d+\+?\)\s*/, '') : tab.title) || tab.url;
    row.append(title);
    if (tab.unread)
        row.append(badge(tab.unread));
    if (tab.muted || tab.audible) {
        const sound = icon(tab.muted ? 'muted' : 'sound');
        sound.classList.add(tab.muted ? 'tab-muted' : 'tab-sound');
        row.append(sound);
    }
    if (!tab.pinned)
        row.append(removeButton('Close tab', () => api.closeTab(tab.id)));
    else if (active)
        row.title = tab.title || tab.url; // the others have the hover preview
    return row;
}
let groups = [];
let activeId = null;
let settingsTab = null; // the tab in front, when it is the settings tab
let edited = false; // the user has typed in the address bar
let editing = null; // id of the group open in the editor
const chips = new Map();
function groupChip(group) {
    const chip = document.createElement('button');
    chip.className = `group-chip c-${group.color}${group.collapsed ? ' collapsed' : ''}`;
    chip.title = 'Click to collapse or expand, right-click to edit';
    if (group.icon !== 'none')
        chip.append(icon(group.icon));
    if (group.name)
        chip.append(span('', group.name));
    chip.addEventListener('click', () => api.updateGroup(group.id, { collapsed: !group.collapsed }));
    chip.addEventListener('contextmenu', () => openEditor(group.id));
    chip.dataset.group = String(group.id);
    chips.set(group.id, chip);
    return chip;
}
// A group's tabs are next to each other, so its chip goes before the first one.
function tabStrip(state) {
    chips.clear();
    return state.tabs.flatMap((tab) => {
        const active = tab.id === state.activeId;
        const group = state.groups.find((g) => g.id === tab.groupId);
        if (!group)
            return [tabElement(tab, active)];
        const parts = chips.has(group.id) ? [] : [groupChip(group)];
        // A collapsed group's chip carries the unread count of the tabs it hides.
        if (group.collapsed && parts.length) {
            const hidden = state.tabs.filter((t) => t.groupId === group.id && t.id !== state.activeId).reduce((sum, t) => sum + t.unread, 0);
            if (hidden)
                parts[0].append(badge(hidden));
        }
        // A collapsed group still shows the tab being viewed.
        if (!group.collapsed || active) {
            const row = tabElement(tab, active);
            row.classList.add('grouped', `c-${group.color}`);
            parts.push(row);
        }
        return parts;
    });
}
function choice(label, selected, content, pick) {
    const button = document.createElement('button');
    button.className = selected ? 'choice selected' : 'choice';
    button.title = label;
    button.append(content);
    button.addEventListener('click', pick);
    return button;
}
function drawChoices(color, current) {
    const colors = GROUP_COLOR_NAMES;
    const icons = ['none', 'star', 'briefcase', 'book', 'code', 'play', 'cart', 'heart'];
    const pick = (patch) => {
        if (editing === null)
            return;
        api.updateGroup(editing, patch);
        drawChoices(patch.color ?? color, patch.icon ?? current);
    };
    el.groupColors.replaceChildren(...colors.map((c) => choice(c, c === color, span(`dot c-${c}`, ''), () => pick({ color: c }))));
    el.groupIcons.replaceChildren(...icons.map((i) => choice(i, i === current, icon(i), () => pick({ icon: i }))));
}
function openEditor(id) {
    const group = groups.find((g) => g.id === id);
    const chip = chips.get(id);
    if (!group || !chip)
        return;
    closePanel();
    hidePreview();
    el.address.blur();
    editing = id;
    el.editor.hidden = false;
    el.editor.style.left = `${Math.max(8, Math.min(chip.getBoundingClientRect().left, window.innerWidth - 264))}px`;
    el.groupName.value = group.name;
    drawChoices(group.color, group.icon);
    resizeChrome();
    el.groupName.focus();
}
function closeEditor() {
    if (el.editor.hidden)
        return;
    editing = null;
    el.editor.hidden = true;
    resizeChrome();
}
function favoriteButton(site) {
    const button = document.createElement('button');
    button.className = 'favorite';
    button.title = site.url;
    // Without an icon of its own, a site shows its initial.
    button.append(site.favicon ? favicon(`fav${site.url}`, site.favicon, '') : span('monogram', (site.title || new URL(site.url).hostname).charAt(0).toUpperCase()));
    button.append(span('favorite-title', site.title || site.url));
    if (site.unread)
        button.append(badge(site.unread));
    button.addEventListener('click', () => {
        closePanel();
        api.navigate(site.url);
    });
    return button;
}
let appearance = { mode: 'dark', theme: 'default', wallpaper: 'daily' };
function drawAppearance() {
    document.documentElement.dataset.theme = appearance.theme;
    for (const b of document.querySelectorAll('[data-mode]'))
        b.setAttribute('aria-pressed', String(b.dataset.mode === appearance.mode));
    for (const b of document.querySelectorAll('[data-theme-choice]'))
        b.setAttribute('aria-pressed', String(b.dataset.themeChoice === appearance.theme));
    for (const b of document.querySelectorAll('[data-wallpaper]'))
        b.setAttribute('aria-pressed', String(b.dataset.wallpaper === appearance.wallpaper));
}
// So does this one.
const lyricsButtons = document.querySelectorAll('[data-lyrics]');
for (const b of lyricsButtons)
    b.addEventListener('click', () => api.setLyrics(b.dataset.lyrics === 'on'));
const waChatButtons = document.querySelectorAll('[data-wa-chat]');
for (const b of waChatButtons)
    b.addEventListener('click', () => api.setWaPrivacy('chat', b.dataset.waChat === 'on'));
const waProfileButtons = document.querySelectorAll('[data-wa-profile]');
for (const b of waProfileButtons)
    b.addEventListener('click', () => api.setWaPrivacy('profile', b.dataset.waProfile === 'on'));
const waNamesButtons = document.querySelectorAll('[data-wa-names]');
for (const b of waNamesButtons)
    b.addEventListener('click', () => api.setWaPrivacy('names', b.dataset.waNames === 'on'));
const miniButtons = document.querySelectorAll('[data-mini]');
for (const b of miniButtons)
    b.addEventListener('click', () => api.setMiniIsland(b.dataset.mini === 'island'));
const glassButtons = document.querySelectorAll('[data-glass]');
for (const b of glassButtons)
    b.addEventListener('click', () => api.setMiniGlass(b.dataset.glass === 'blur'));
const autoButtons = document.querySelectorAll('[data-auto]');
for (const b of autoButtons)
    b.addEventListener('click', () => api.setMiniAuto(b.dataset.auto));
document.getElementById('mini-style').hidden = !api.isMac; // only macOS has the island
// Appearance applies as soon as it is picked; no Save needed.
for (const b of document.querySelectorAll('[data-mode]')) {
    b.addEventListener('click', () => api.setAppearance({ ...appearance, mode: b.dataset.mode }));
}
for (const b of document.querySelectorAll('[data-theme-choice]')) {
    b.addEventListener('click', () => api.setAppearance({ ...appearance, theme: b.dataset.themeChoice }));
}
for (const b of document.querySelectorAll('[data-wallpaper]')) {
    b.addEventListener('click', () => api.setAppearance({ ...appearance, wallpaper: b.dataset.wallpaper }));
}
const paletteBox = document.getElementById('palette');
let lastState = null;
// Tabs that do not fit scroll sideways. The wheel glides them there, and a fade marks each side that has more.
const stillMotion = matchMedia('(prefers-reduced-motion: reduce)');
let tabsTarget = 0;
let tabsFrame = 0;
function glideTabs(to) {
    tabsTarget = Math.max(0, Math.min(el.tabs.scrollWidth - el.tabs.clientWidth, to));
    if (stillMotion.matches) {
        el.tabs.scrollLeft = tabsTarget;
        return;
    }
    if (tabsFrame)
        return;
    const step = () => {
        const gap = tabsTarget - el.tabs.scrollLeft;
        const before = el.tabs.scrollLeft;
        el.tabs.scrollLeft += Math.sign(gap) * Math.max(1, Math.abs(gap) * 0.22);
        // Arrived, or stopped by an end of the strip.
        tabsFrame = Math.abs(gap) <= 1 || el.tabs.scrollLeft === before ? 0 : requestAnimationFrame(step);
    };
    tabsFrame = requestAnimationFrame(step);
}
function markTabEdges() {
    const max = el.tabs.scrollWidth - el.tabs.clientWidth;
    el.tabs.classList.toggle('more-left', el.tabs.scrollLeft > 1);
    el.tabs.classList.toggle('more-right', el.tabs.scrollLeft < max - 1);
}
// Brings the active tab clear of the faded edges.
function revealActiveTab() {
    const tab = el.tabs.querySelector('.tab.active');
    if (!tab)
        return;
    const strip = el.tabs.getBoundingClientRect();
    const box = tab.getBoundingClientRect();
    const room = 40;
    if (box.left < strip.left + room)
        glideTabs(el.tabs.scrollLeft + box.left - strip.left - room);
    else if (box.right > strip.right - room)
        glideTabs(el.tabs.scrollLeft + box.right - strip.right + room);
}
el.tabs.addEventListener('wheel', (event) => {
    // A touchpad's sideways swipe already scrolls; only the up/down wheel is turned sideways.
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || el.tabs.scrollWidth <= el.tabs.clientWidth)
        return;
    event.preventDefault();
    const delta = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 40 : event.deltaY;
    glideTabs((tabsFrame ? tabsTarget : el.tabs.scrollLeft) + delta);
}, { passive: false });
el.tabs.addEventListener('scroll', markTabEdges, { passive: true });
window.addEventListener('resize', () => lastState && render(lastState));
let favorites = [];
let barLimit = 8;
// The folder button lists every favorite and lets you choose which ones the bar shows.
function drawFavmenu() {
    if (el.favmenu.hidden)
        return;
    const shown = favorites.filter((s) => s.bar).length;
    const rows = favorites.map((site) => {
        const row = document.createElement('div');
        row.className = 'row';
        row.addEventListener('click', () => {
            closeFavmenu();
            api.navigate(site.url);
        });
        const toggle = document.createElement('button');
        toggle.className = site.bar ? 'small-btn on' : 'small-btn';
        toggle.title = site.bar ? 'Hide from the bar' : shown >= barLimit ? `The bar is full (${barLimit})` : 'Show in the bar';
        toggle.disabled = !site.bar && shown >= barLimit;
        toggle.append(icon('star'));
        toggle.addEventListener('click', (event) => {
            event.stopPropagation();
            api.setFavoriteBar(site.url, !site.bar);
        });
        row.append(menuIcon(site.favicon ? favicon(`menu${site.url}`, site.favicon, '') : monogram(site.title || site.url)), menuText(site.title || site.url, site.url), toggle);
        return row;
    });
    const note = span('menu-note', favorites.length ? `${shown} of ${barLimit} shown in the bar` : 'No favorites yet');
    el.favmenu.replaceChildren(...rows, note);
    resizeChrome();
}
function closeFavmenu() {
    if (el.favmenu.hidden)
        return;
    el.favmenu.hidden = true;
    resizeChrome();
}
el.favoritesButton.addEventListener('click', () => {
    if (!el.favmenu.hidden)
        return closeFavmenu();
    closePanel();
    closeEditor();
    closeDropdown();
    closeDownloads();
    hidePreview();
    el.favmenu.hidden = false;
    drawFavmenu();
});
document.addEventListener('mousedown', (event) => {
    const target = event.target;
    if (!el.favmenu.contains(target) && !el.favoritesButton.contains(target))
        closeFavmenu();
});
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape')
        closeFavmenu();
});
window.addEventListener('blur', closeFavmenu);
function drawFavoritesSettings() {
    el.favoritesList.replaceChildren(...(favorites.length
        ? favorites.map((site) => {
            const row = document.createElement('div');
            row.className = 'row';
            const text = span('row-text', site.title || site.url);
            text.append(span('row-url', site.url));
            row.append(site.favicon ? favicon(`set${site.url}`, site.favicon, '') : icon('globe'), text, removeButton('Remove from favorites', () => api.unpin(site.url)));
            return row;
        })
        : [span('history-empty', 'No favorites yet')]));
}
function render(state) {
    showProfile(state.profile); // first: it changes the room left for tabs
    mediaButton.classList.toggle('playing', state.media);
    adblockButton.style.opacity = state.adblock ? '' : '0.4';
    adblockButton.title = state.adblock ? 'Ad blocker is on (click to turn off)' : 'Ad blocker is off (click to turn on)';
    adblockButton.setAttribute('aria-pressed', String(state.adblock));
    for (const b of lyricsButtons)
        b.setAttribute('aria-pressed', String((b.dataset.lyrics === 'on') === state.lyrics));
    for (const b of waChatButtons)
        b.setAttribute('aria-pressed', String((b.dataset.waChat === 'on') === state.waBlurChat));
    for (const b of waProfileButtons)
        b.setAttribute('aria-pressed', String((b.dataset.waProfile === 'on') === state.waBlurProfile));
    for (const b of waNamesButtons)
        b.setAttribute('aria-pressed', String((b.dataset.waNames === 'on') === state.waShowNames));
    for (const b of miniButtons)
        b.setAttribute('aria-pressed', String((b.dataset.mini === 'island') === state.miniIsland));
    for (const b of glassButtons)
        b.setAttribute('aria-pressed', String((b.dataset.glass === 'blur') === state.miniGlass));
    for (const b of autoButtons)
        b.setAttribute('aria-pressed', String(b.dataset.auto === state.miniAuto));
    appearance = state.appearance;
    drawAppearance();
    lastState = state;
    update = state.update;
    el.updateBadge.hidden = !update;
    el.updateBadge.textContent = `Update v${update?.version}`;
    el.updateBadge.title = 'A newer version is available. Click to see what changed.';
    if (!update)
        closeUpdate();
    favorites = state.favorites;
    drawFavoritesSettings();
    barLimit = state.barLimit;
    drawFavmenu();
    groups = state.groups;
    const switched = activeId !== state.activeId;
    if (switched)
        closeFind(); // the search belongs to the tab being left
    activeId = state.activeId;
    const nowSettings = state.isActiveSettings ? state.activeId : null;
    if (nowSettings !== settingsTab) {
        settingsTab = nowSettings;
        if (settingsTab !== null)
            void openSettings();
        else if (!el.settings.hidden)
            closePanel();
    }
    if (stripDrag)
        heldStrip = { state, switched: switched || !!heldStrip?.switched };
    else
        drawStrip(state, switched);
    if (hoverId !== null && (hoverId === state.activeId || !state.tabs.some((t) => t.id === hoverId)))
        hidePreview();
    if (editing !== null && !groups.some((g) => g.id === editing))
        closeEditor();
    el.back.disabled = !state.canGoBack;
    el.forward.disabled = !state.canGoForward;
    el.pin.classList.toggle('pinned', state.isActivePinned);
    el.pin.title = state.isActivePinned ? 'Unpin this page' : 'Pin this page';
    const barSites = state.favorites.filter((s) => s.bar);
    el.favorites.replaceChildren(...(barSites.length ? barSites.map(favoriteButton) : [span('favorites-empty', state.favorites.length ? 'Choose favorites to show with the folder button' : 'Pin pages with the star to keep them here')]));
    const current = state.tabs.find((t) => t.id === state.activeId)?.url ?? '';
    const web = /^https?:/.test(current);
    const insecure = current.startsWith('http:');
    el.siteButton.hidden = !web;
    document.getElementById('qr-btn').hidden = !web;
    if (!web || shownUrl !== `${state.activeId} ${current}`)
        closePop(document.getElementById('qr-panel')); // another page
    el.siteButton.classList.toggle('insecure', insecure);
    el.siteButton.replaceChildren(icon(insecure ? 'unlock' : 'lock'));
    if (siteUrl !== null && siteUrl !== `${state.activeId} ${current}`)
        closeSite(); // it described another page
    shownUrl = `${state.activeId} ${current}`;
    if (switched)
        closePop(zoomPanel);
    drawZoom(state.zoom);
    for (const [id, image] of faviconCache)
        if (!image.isConnected)
            faviconCache.delete(id); // closed tabs, old icons
    const active = state.tabs.find((t) => t.id === state.activeId);
    const url = active && !isBlank(active.url) ? active.url : '';
    // Keep the box in step with the tab unless the user is editing it.
    if (active && !edited && el.address.value !== url) {
        el.address.value = url;
        if (document.activeElement === el.address)
            el.address.select();
    }
}
// Every toolbar action leaves the history panel, so its effect is visible.
function onToolbar(button, action) {
    button.addEventListener('click', () => {
        closePanel();
        action();
    });
}
onToolbar(el.newTab, () => api.newTab());
onToolbar(el.back, () => api.back());
onToolbar(el.forward, () => api.forward());
onToolbar(el.reload, () => api.reload());
onToolbar(el.home, () => api.home());
onToolbar(el.pin, () => api.togglePin());
const adblockButton = document.getElementById('adblock-btn');
onToolbar(adblockButton, () => api.toggleAdblock());
onToolbar(document.getElementById('incognito-btn'), () => api.newIncognito());
onToolbar(document.getElementById('devtools-btn'), () => api.toggleDevTools());
onToolbar(document.getElementById('memory-btn'), () => api.showMemory());
// ---- Site settings: what the site in the active tab may do ----
const PERMISSION_LABELS = {
    notifications: 'Notifications',
    geolocation: 'Location',
    camera: 'Camera',
    microphone: 'Microphone',
    'clipboard-read': 'Read clipboard',
};
const CHOICES = [['ask', 'Ask'], ['allow', 'Allow'], ['block', 'Block']];
let shownUrl = ''; // "tab url" of the active tab
let siteUrl = null; // the one the open panel describes
function closeSite() {
    siteUrl = null;
    if (el.sitePanel.hidden)
        return;
    el.sitePanel.hidden = true;
    resizeChrome();
}
function permissionRow(origin, kind, value) {
    const row = document.createElement('div');
    row.className = 'permission';
    const segments = document.createElement('div');
    segments.className = 'segments';
    segments.setAttribute('role', 'group');
    segments.setAttribute('aria-label', PERMISSION_LABELS[kind] ?? kind);
    for (const [choice, label] of CHOICES) {
        const button = document.createElement('button');
        button.textContent = label;
        button.setAttribute('aria-pressed', String(choice === value));
        button.addEventListener('click', async () => {
            await api.setSitePermission(origin, kind, choice);
            for (const other of segments.children)
                other.setAttribute('aria-pressed', String(other === button));
            el.siteNote.textContent = 'Reload the page to apply the change.';
            el.siteReload.hidden = false;
            resizeChrome();
        });
        segments.append(button);
    }
    row.append(span('', PERMISSION_LABELS[kind] ?? kind), segments);
    return row;
}
async function openSite() {
    const url = shownUrl;
    const site = await api.siteInfo();
    if (!site || url !== shownUrl)
        return;
    closePanel();
    closeEditor();
    closeDropdown();
    hidePreview();
    siteUrl = url;
    el.siteHost.textContent = site.host;
    el.siteSecurity.textContent = !site.secure
        ? 'Not secure. Others on the network can read what you send to this site.'
        : site.acceptedCertificate
            ? 'You chose to continue past a certificate warning for this site.'
            : 'The connection is encrypted.';
    el.siteForget.hidden = !site.acceptedCertificate;
    el.siteForget.onclick = async () => {
        await api.forgetCertificate(site.origin);
        el.siteForget.hidden = true;
        el.siteNote.textContent = 'Restart the app to see the warning again.';
        resizeChrome();
    };
    el.sitePermissions.replaceChildren(...(site.permissions ?? []).map((p) => permissionRow(site.origin, p.kind, p.value)));
    el.siteNote.textContent = site.permissions ? '' : 'Only secure (HTTPS) sites can be given permissions.';
    el.siteReload.hidden = true;
    el.sitePanel.hidden = false;
    const left = el.siteButton.getBoundingClientRect().left - 4;
    el.sitePanel.style.left = `${Math.max(8, Math.min(left, window.innerWidth - 328))}px`;
    resizeChrome();
}
el.siteButton.addEventListener('click', () => (el.sitePanel.hidden ? void openSite() : closeSite()));
el.siteReload.addEventListener('click', () => {
    closeSite();
    api.reload();
});
document.addEventListener('mousedown', (event) => {
    const target = event.target;
    if (!el.sitePanel.contains(target) && !el.siteButton.contains(target))
        closeSite();
});
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape')
        closeSite();
});
window.addEventListener('blur', closeSite);
let items = [];
let selected = -1;
let typed = '';
let request = 0; // bumped on every change so late answers are ignored
function closeDropdown() {
    request++;
    items = [];
    selected = -1;
    drawDropdown();
}
function open(url) {
    closeDropdown();
    api.navigate(url);
    el.address.blur();
}
function span(className, text) {
    const node = document.createElement('span');
    node.className = className;
    node.textContent = text;
    return node;
}
// A menu entry's two lines: the name, and under it a short form of the address.
function menuText(title, url) {
    const text = span('row-text', '');
    text.append(span('row-title', title));
    if (url)
        text.append(span('row-url', url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')));
    return text;
}
// The square in front of a menu entry: the site's icon, or something standing in for it.
function menuIcon(content) {
    const tile = span('row-icon', '');
    tile.append(content);
    return tile;
}
const monogram = (title) => span('row-letter', title.charAt(0).toUpperCase());
function suggestionElement(item, index) {
    const row = document.createElement('div');
    row.className = index === selected ? 'row selected' : 'row';
    row.addEventListener('click', () => open(item.url));
    row.append(menuIcon(item.favicon ? favicon(`suggest${item.url}`, item.favicon, '') : icon(item.icon)), menuText(item.text, item.detail));
    if (item.fromHistory) {
        row.append(removeButton('Remove from history', async () => {
            await api.removeHistory(item.url);
            void suggest(typed);
        }));
    }
    return row;
}
// The panel needs the whole window (main caps the height), the dropdown only what it covers.
function resizeChrome() {
    // Extra pixels leave room for the shadow.
    const dropdown = items.length ? Math.ceil(el.dropdown.getBoundingClientRect().bottom) + 16 : 0;
    const editor = el.editor.hidden ? 0 : Math.ceil(el.editor.getBoundingClientRect().bottom) + 16;
    const site = el.sitePanel.hidden ? 0 : Math.ceil(el.sitePanel.getBoundingClientRect().bottom) + 16;
    const preview = el.preview.hidden ? 0 : Math.ceil(el.preview.getBoundingClientRect().bottom) + 16;
    const find = el.find.hidden ? 0 : Math.ceil(el.find.getBoundingClientRect().bottom) + 16;
    const downloads = el.downloads.hidden ? 0 : Math.ceil(el.downloads.getBoundingClientRect().bottom) + 16;
    const favmenu = el.favmenu.hidden ? 0 : Math.ceil(el.favmenu.getBoundingClientRect().bottom) + 16;
    const qr = qrPanel.hidden ? 0 : Math.ceil(qrPanel.getBoundingClientRect().bottom) + 16;
    const profiles = profilesPanel.hidden ? 0 : Math.ceil(profilesPanel.getBoundingClientRect().bottom) + 16;
    const menu = menuPanel.hidden ? 0 : Math.ceil(menuPanel.getBoundingClientRect().bottom) + 16;
    const media = mediaPanel.hidden ? 0 : Math.ceil(mediaPanel.getBoundingClientRect().bottom) + 16;
    const updating = updatePanel.hidden ? 0 : Math.ceil(updatePanel.getBoundingClientRect().bottom) + 16;
    const palette = paletteBox.hidden ? 0 : Math.ceil(paletteBox.getBoundingClientRect().bottom) + 16;
    const zoom = zoomPanel.hidden ? 0 : Math.ceil(zoomPanel.getBoundingClientRect().bottom) + 16;
    api.setDropdownHeight(panelOpen() ? 100000 : Math.max(palette, dropdown, editor, preview, find, site, downloads, favmenu, updating, qr, profiles, menu, media, zoom));
}
function drawDropdown() {
    el.dropdown.replaceChildren(...items.map(suggestionElement));
    el.dropdown.hidden = items.length === 0;
    resizeChrome();
}
function fromHistory(entry) {
    return { icon: 'clock', text: entry.title, detail: entry.url, url: entry.url, fromHistory: true, favicon: entry.favicon };
}
function fromGoogle(query) {
    const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    return { icon: 'search', text: query, detail: '', url, fromHistory: false };
}
// History is shown at once; Google's suggestions are appended when they arrive.
async function suggest(query) {
    const current = ++request;
    typed = query;
    const history = (await api.searchHistory(query)).map(fromHistory);
    if (current !== request)
        return;
    items = history;
    selected = -1;
    drawDropdown();
    const remote = await api.suggest(query);
    if (current !== request || remote.length === 0)
        return;
    items = [...history, ...remote.map(fromGoogle)];
    drawDropdown();
}
function select(step) {
    if (items.length === 0)
        return;
    // -1 is the user's own text, so the arrows cycle through it too.
    selected = ((selected + 1 + step + items.length + 1) % (items.length + 1)) - 1;
    const item = items[selected];
    el.address.value = !item ? typed : item.fromHistory ? item.url : item.text;
    request++; // stop a late answer from reshuffling the list under the cursor
    drawDropdown();
}
el.address.addEventListener('input', () => {
    edited = true;
    void suggest(el.address.value);
});
el.address.addEventListener('keydown', (event) => {
    if (event.isComposing)
        return;
    if (event.key === 'Enter') {
        const item = items[selected];
        open(item ? item.url : el.address.value);
    }
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        select(event.key === 'ArrowDown' ? 1 : -1);
    }
    else if (event.key === 'Escape') {
        if (items.length)
            closeDropdown();
        else
            el.address.blur();
    }
});
el.address.addEventListener('focus', () => {
    hidePreview();
    closePanel();
    el.address.select();
});
// Recent history opens on a click, not on focus, so switching tabs does not cover the page with it.
// The box holds the current URL, so show the latest history rather than filtering by it.
el.address.addEventListener('click', () => {
    if (items.length === 0)
        void suggest('');
});
el.address.addEventListener('blur', () => {
    edited = false;
    closeDropdown();
});
// Keep focus in the address bar while clicking inside the list.
el.dropdown.addEventListener('mousedown', (event) => event.preventDefault());
let confirmingClear = false;
let panelRequest = 0;
function historyRow(entry) {
    const row = document.createElement('div');
    row.className = 'row';
    row.addEventListener('click', () => {
        closePanel();
        api.navigate(entry.url);
    });
    // The date is in the group heading above, so a row only needs the time.
    const time = entry.time ? new Date(entry.time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
    const text = span('row-text', entry.title);
    text.append(span('row-url', entry.url));
    const remove = removeButton('Remove from history', async () => {
        await api.removeHistory(entry.url);
        void drawHistory();
    });
    row.append(span('history-time', time), text, remove);
    return row;
}
// Clearing takes two clicks: the first only arms the button.
function setConfirming(value) {
    confirmingClear = value;
    el.historyClear.textContent = value ? 'Click again to delete all' : 'Clear all';
    el.historyClear.classList.toggle('danger', value);
}
// A day as "YYYY-MM-DD" in local time, the same form a date input uses, so days compare as text.
function dayKey(date) {
    const two = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
function daysAgo(count) {
    const date = new Date();
    date.setDate(date.getDate() - count);
    return dayKey(date);
}
// The first and last day to show; an empty string leaves that side open.
function dateBounds() {
    const from = el.historyFrom.value;
    const to = el.historyTo.value;
    switch (el.historyRange.value) {
        case 'today': return [daysAgo(0), daysAgo(0)];
        case 'yesterday': return [daysAgo(1), daysAgo(1)];
        case 'week': return [daysAgo(6), daysAgo(0)];
        case 'month': return [daysAgo(29), daysAgo(0)];
        case 'day': return [from, from];
        case 'range': return from && to && from > to ? [to, from] : [from, to]; // picked backwards still works
        default: return ['', ''];
    }
}
function inBounds(entry, [from, to]) {
    if (!from && !to)
        return true;
    if (!entry.time)
        return false; // saved by an older version, date unknown
    const day = dayKey(new Date(entry.time));
    return (!from || day >= from) && (!to || day <= to);
}
function dayTitle(key) {
    if (!key)
        return 'Date unknown';
    const full = new Date(`${key}T00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    if (key === daysAgo(0))
        return `Today, ${full}`;
    return key === daysAgo(1) ? `Yesterday, ${full}` : full;
}
// Entries arrive newest first, so each day's rows are already next to each other.
function groupedByDay(entries) {
    const groups = new Map();
    for (const entry of entries) {
        const key = entry.time ? dayKey(new Date(entry.time)) : '';
        groups.set(key, [...(groups.get(key) ?? []), entry]);
    }
    return [...groups].map(([key, list]) => {
        const section = document.createElement('section');
        section.className = 'history-day';
        const heading = document.createElement('h2');
        heading.append(span('', dayTitle(key)), span('history-count', `${list.length} ${list.length === 1 ? 'page' : 'pages'}`));
        section.append(heading, ...list.map(historyRow));
        return section;
    });
}
function showDateFields() {
    const mode = el.historyRange.value;
    el.historyFromLabel.hidden = mode !== 'day' && mode !== 'range';
    el.historyToLabel.hidden = mode !== 'range';
    el.historyFromLabel.firstElementChild.textContent = mode === 'day' ? 'Date' : 'From';
    el.historyFrom.max = el.historyTo.max = daysAgo(0);
}
async function drawHistory() {
    const current = ++panelRequest;
    const query = el.historyFilter.value;
    const [all, shown] = await Promise.all([api.listHistory(''), api.listHistory(query)]);
    if (current !== panelRequest)
        return;
    el.historyClear.disabled = all.length === 0;
    const bounds = dateBounds();
    const dated = shown.filter((entry) => inBounds(entry, bounds));
    if (dated.length)
        el.historyList.replaceChildren(...groupedByDay(dated));
    else
        el.historyList.replaceChildren(span('history-empty', all.length ? 'No matches' : 'No history yet'));
}
function openPanel() {
    closePop(menuPanel);
    closePop(qrPanel);
    closePop(profilesPanel);
    el.settings.hidden = true;
    hidePreview();
    closeEditor();
    closeDropdown();
    el.address.blur();
    el.panel.hidden = false;
    el.historyFilter.value = '';
    el.historyRange.value = 'all';
    el.historyFrom.value = el.historyTo.value = '';
    showDateFields();
    setConfirming(false);
    resizeChrome();
    el.historyFilter.focus();
    void drawHistory();
}
const panelOpen = () => !el.panel.hidden || !el.settings.hidden;
// The user closed the panel to get back to the tab, so the keyboard goes back there too.
function dismissPanel() {
    if (!panelOpen())
        return;
    // Closing the settings closes their tab; main then picks the tab to show.
    const done = el.settings.hidden ? null : settingsTab;
    closePanel();
    if (done !== null)
        api.closeTab(done);
    else
        api.focusPage();
}
// Closes whichever full-window panel is open: history or settings.
function closePanel() {
    closeSite();
    if (!panelOpen())
        return;
    el.panel.hidden = true;
    el.settings.hidden = true;
    resizeChrome();
}
el.historyButton.addEventListener('click', () => (el.panel.hidden ? openPanel() : dismissPanel()));
el.historyClose.addEventListener('click', dismissPanel);
el.historyFilter.addEventListener('input', () => void drawHistory());
el.historyRange.addEventListener('change', () => {
    showDateFields();
    // Start from today instead of an empty box.
    if (!el.historyFrom.value && (el.historyRange.value === 'day' || el.historyRange.value === 'range'))
        el.historyFrom.value = daysAgo(el.historyRange.value === 'range' ? 6 : 0);
    if (!el.historyTo.value && el.historyRange.value === 'range')
        el.historyTo.value = daysAgo(0);
    void drawHistory();
});
for (const input of [el.historyFrom, el.historyTo])
    input.addEventListener('input', () => void drawHistory());
el.historyClear.addEventListener('click', async () => {
    if (!confirmingClear)
        return setConfirming(true);
    setConfirming(false);
    await api.clearHistory(); // all entries, not only the ones matching the filter
    void drawHistory();
});
el.historyClear.addEventListener('blur', () => setConfirming(false));
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape')
        dismissPanel();
});
el.groupName.addEventListener('input', () => {
    if (editing !== null)
        api.updateGroup(editing, { name: el.groupName.value });
});
el.groupName.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing)
        closeEditor();
});
el.ungroup.addEventListener('click', () => {
    if (editing !== null)
        api.ungroup(editing);
    closeEditor();
});
el.closeGroup.addEventListener('click', () => {
    if (editing !== null)
        api.closeGroup(editing);
    closeEditor();
});
// Clicking elsewhere, in the toolbar or on the page, or pressing Escape closes the editor.
document.addEventListener('mousedown', (event) => {
    if (!el.editor.contains(event.target))
        closeEditor();
});
window.addEventListener('blur', closeEditor);
window.addEventListener('blur', hidePreview);
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape')
        closeEditor();
});
api.onFocusAddress(() => {
    if (panelOpen() || !el.editor.hidden)
        return;
    edited = false;
    closeDropdown();
    el.address.focus();
    el.address.select();
});
let downloads = [];
const megabytes = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;
function downloadStatus(d) {
    const size = d.total ? `${megabytes(d.received)} / ${megabytes(d.total)}` : megabytes(d.received);
    if (d.state === 'progressing')
        return size;
    if (d.state === 'paused')
        return `Paused, ${size}`;
    if (d.state === 'completed')
        return `Done, ${megabytes(d.received)}`;
    return d.state === 'cancelled' ? 'Cancelled' : 'Failed';
}
function downloadButton(title, name, id, action) {
    const button = document.createElement('button');
    button.className = 'small-btn';
    button.title = title;
    button.append(icon(name));
    button.addEventListener('click', (event) => {
        event.stopPropagation();
        api.downloadAction(id, action);
    });
    return button;
}
function downloadRow(d) {
    const row = document.createElement('div');
    row.className = 'row download';
    const active = d.state === 'progressing' || d.state === 'paused';
    if (d.state === 'completed')
        row.addEventListener('click', () => api.downloadAction(d.id, 'open'));
    const text = span('row-text', d.name);
    text.append(span('row-url', downloadStatus(d)));
    const body = document.createElement('div');
    body.className = 'download-body';
    body.append(text);
    if (active) {
        const bar = document.createElement('div');
        bar.className = d.total ? 'bar' : 'bar unknown';
        const fill = document.createElement('div');
        fill.style.width = d.total ? `${Math.min(100, (d.received / d.total) * 100)}%` : '100%';
        bar.append(fill);
        body.append(bar);
    }
    row.append(icon('download'), body);
    if (d.state === 'progressing')
        row.append(downloadButton('Pause', 'pause', d.id, 'pause'));
    if (d.state === 'paused')
        row.append(downloadButton('Resume', 'play', d.id, 'resume'));
    if (d.state === 'completed')
        row.append(downloadButton('Show in folder', 'folder', d.id, 'show'));
    row.append(downloadButton(active ? 'Cancel' : 'Remove from list', 'close', d.id, active ? 'cancel' : 'remove'));
    return row;
}
function drawDownloads() {
    el.downloadsButton.classList.toggle('busy', downloads.some((d) => d.state === 'progressing'));
    if (el.downloads.hidden)
        return;
    const clear = document.createElement('button');
    clear.className = 'text-btn';
    clear.textContent = 'Clear finished';
    clear.disabled = !downloads.some((d) => d.state !== 'progressing' && d.state !== 'paused');
    clear.hidden = clear.disabled; // nothing to clear, so no button
    clear.addEventListener('click', () => api.downloadAction(0, 'clear'));
    el.downloads.replaceChildren(...(downloads.length ? downloads.map(downloadRow) : [span('menu-note', 'No downloads yet')]), clear);
    resizeChrome();
}
function closeDownloads() {
    if (el.downloads.hidden)
        return;
    el.downloads.hidden = true;
    resizeChrome();
}
function openDownloads() {
    closePanel();
    closeEditor();
    closeDropdown();
    closeFavmenu();
    hidePreview();
    el.downloads.hidden = false;
    drawDownloads();
}
// A list that opened by itself also closes by itself, unless the pointer gets to it.
let downloadsTimer = 0;
const keepDownloads = () => window.clearTimeout(downloadsTimer);
function closeDownloadsSoon() {
    keepDownloads();
    downloadsTimer = window.setTimeout(closeDownloads, 5000);
}
el.downloadsButton.addEventListener('click', () => {
    keepDownloads();
    if (el.downloads.hidden)
        openDownloads();
    else
        closeDownloads();
});
el.downloads.addEventListener('mouseenter', keepDownloads);
const popupOpen = () => panelOpen() || items.length > 0 || [el.editor, el.sitePanel, el.favmenu, updatePanel, qrPanel, profilesPanel, menuPanel, mediaPanel, paletteBox].some((e) => !e.hidden);
// It never takes the place of something the user has open.
api.onDownloadStarted(() => {
    if (popupOpen() || document.activeElement === el.address || !el.downloads.hidden)
        return;
    closePop(zoomPanel); // it is in the same place
    openDownloads();
    closeDownloadsSoon();
});
// Clicking elsewhere (but not on the button, which toggles) or pressing Escape closes the list.
document.addEventListener('mousedown', (event) => {
    const target = event.target;
    if (!el.downloads.contains(target) && !el.downloadsButton.contains(target))
        closeDownloads();
});
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape')
        closeDownloads();
});
window.addEventListener('blur', closeDownloads);
api.onDownloads((list) => {
    downloads = list;
    drawDownloads();
});
void api.listDownloads().then((list) => {
    downloads = list;
    drawDownloads();
});
// Fields that do not apply to the chosen mode are greyed out.
function enableFields() {
    el.proxyServer.disabled = el.proxyBypass.disabled = el.proxyMode.value !== 'manual';
    el.dnsUrl.disabled = el.dnsMode.value !== 'custom';
}
function showStatus(message, error = false) {
    el.settingsStatus.textContent = message;
    el.settingsStatus.classList.toggle('error', error);
}
async function openSettings() {
    const saved = await api.getNetwork();
    if (settingsTab === null)
        return; // another tab came to the front meanwhile
    closePanel();
    closeEditor();
    hidePreview();
    closeDropdown();
    el.address.blur();
    el.proxyMode.value = saved.proxyMode;
    el.proxyServer.value = saved.proxyServer;
    el.proxyBypass.value = saved.proxyBypass;
    el.dnsMode.value = saved.dnsMode;
    el.dnsUrl.value = saved.dnsUrl;
    enableFields();
    showSection('network');
    el.settings.hidden = false;
    resizeChrome();
    el.proxyMode.focus();
}
el.settingsButton.addEventListener('click', () => {
    if (!el.settings.hidden)
        dismissPanel();
    else if (settingsTab !== null)
        void openSettings();
    else
        api.openSettings();
});
el.settingsClose.addEventListener('click', dismissPanel);
el.settingsForm.addEventListener('change', () => {
    enableFields();
    showStatus('');
});
document.getElementById('open-history')?.addEventListener('click', openPanel);
function showSection(name) {
    for (const nav of document.querySelectorAll('.nav-btn'))
        nav.classList.toggle('active', nav.dataset.section === name);
    for (const section of el.settingsForm.querySelectorAll('.section'))
        section.hidden = section.dataset.section !== name;
    document.getElementById('settings-save').hidden = name !== 'network'; // only the network fields are saved
    showStatus('');
}
for (const nav of document.querySelectorAll('.nav-btn'))
    nav.addEventListener('click', () => showSection(nav.dataset.section));
for (const button of el.settingsForm.querySelectorAll('[data-clear]')) {
    button.addEventListener('click', async () => {
        const cleared = await api.clearData(button.dataset.clear);
        showStatus(cleared ? `Cleared: ${button.textContent}` : '');
    });
}
const updateButton = document.getElementById('update-btn');
const updatePin = document.getElementById('update-pin');
updatePin.value = localStorage.getItem('update-pin') ?? '';
api.appVersion().then((v) => (document.getElementById('app-version').textContent = `Ambaser v${v}`));
updateButton.addEventListener('click', async () => {
    updateButton.disabled = true;
    showStatus('Updating…');
    localStorage.setItem('update-pin', updatePin.value);
    showStatus(await api.updateApp(updatePin.value));
    updateButton.disabled = false;
});
el.settingsForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const error = await api.setNetwork({
        proxyMode: el.proxyMode.value,
        proxyServer: el.proxyServer.value,
        proxyBypass: el.proxyBypass.value,
        dnsMode: el.dnsMode.value,
        dnsUrl: el.dnsUrl.value,
    });
    showStatus(error || 'Saved. Reload open pages to use the new settings.', error !== '');
});
function openFind() {
    closePanel();
    closeDropdown();
    el.find.hidden = false;
    resizeChrome();
    el.findText.focus();
    el.findText.select();
    if (el.findText.value)
        api.find(el.findText.value, true, false);
}
function closeFind() {
    if (el.find.hidden)
        return;
    el.find.hidden = true;
    el.findCount.textContent = '';
    api.stopFind();
    resizeChrome();
}
el.findText.addEventListener('input', () => {
    el.findCount.textContent = '';
    api.find(el.findText.value, true, false);
});
el.findText.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing)
        api.find(el.findText.value, !event.shiftKey, true);
    else if (event.key === 'Escape')
        closeFind();
});
el.findPrev.addEventListener('click', () => api.find(el.findText.value, false, true));
el.findNext.addEventListener('click', () => api.find(el.findText.value, true, true));
el.findClose.addEventListener('click', closeFind);
api.onShowFind(openFind);
api.onFindResult((current, total) => {
    el.findCount.textContent = total ? `${current} / ${total}` : 'No results';
});
api.onShowHistory(openPanel);
api.onEditGroup(openEditor);
api.onState(render);
// The update popup: what is new, and the choice to install it now or not.
let update = null;
const updatePanel = document.getElementById('update-panel');
const updateNow = document.getElementById('update-now');
const updateStatus = document.getElementById('update-status');
function closeUpdate() {
    if (updatePanel.hidden)
        return;
    updatePanel.hidden = true;
    resizeChrome();
}
function openUpdate() {
    if (!update)
        return;
    closePanel();
    closeEditor();
    closeDropdown();
    closeFavmenu();
    closeDownloads();
    hidePreview();
    document.getElementById('update-title').textContent = `Ambaser ${update.version} is available`;
    const sections = [['New', update.features], ['Bug fixes', update.fixes], ['Other changes', update.other]];
    const nodes = sections.filter(([, items]) => items.length).flatMap(([title, items]) => {
        const heading = document.createElement('h2');
        heading.textContent = title;
        const list = document.createElement('ul');
        list.append(...items.map((item) => Object.assign(document.createElement('li'), { textContent: item })));
        return [heading, list];
    });
    document.getElementById('update-notes').replaceChildren(...(nodes.length ? nodes : [span('menu-note', 'No release notes for this install.')]));
    updatePanel.hidden = false;
    resizeChrome();
}
el.updateBadge.addEventListener('click', () => (updatePanel.hidden ? openUpdate() : closeUpdate()));
document.getElementById('update-later').addEventListener('click', closeUpdate);
updateNow.addEventListener('click', async () => {
    updateNow.disabled = true;
    updateStatus.textContent = 'Updating…';
    resizeChrome();
    // Installs without git need the PIN saved in Settings > About.
    updateStatus.textContent = await api.updateApp(localStorage.getItem('update-pin') ?? '');
    updateNow.disabled = false;
    resizeChrome();
});
document.addEventListener('mousedown', (event) => {
    const target = event.target;
    if (!updatePanel.contains(target) && !el.updateBadge.contains(target))
        closeUpdate();
});
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape')
        closeUpdate();
});
window.addEventListener('blur', closeUpdate);
// ---- QR code and profiles: small panels under their toolbar buttons ----
const qrPanel = document.getElementById('qr-panel');
const qrImage = document.getElementById('qr-image');
const qrText = document.getElementById('qr-url');
const profilesPanel = document.getElementById('profiles-panel');
const profilesList = document.getElementById('profiles-list');
const profilesForm = document.getElementById('profiles-form');
const profileInput = document.getElementById('profile-name');
const profilesNote = document.getElementById('profiles-note');
function closePop(panel) {
    if (panel.hidden)
        return;
    panel.hidden = true;
    if (panel === zoomPanel)
        drawZoom(zoomPercent);
    resizeChrome();
}
function placeUnder(button, panel) {
    panel.style.right = `${Math.max(8, window.innerWidth - button.getBoundingClientRect().right - 4)}px`;
}
// The button toggles its panel; clicking elsewhere, leaving the window or pressing Escape closes it.
function popup(button, panel, fill) {
    button.addEventListener('click', async () => {
        if (!panel.hidden)
            return closePop(panel);
        await fill();
        closePanel();
        closeEditor();
        closeDropdown();
        closeFavmenu();
        hidePreview();
        panel.hidden = false;
        // A button in the address bar gets its panel right under it, not at the window's edge.
        if (button.closest('.address-box'))
            placeUnder(button, panel);
        resizeChrome();
    });
    document.addEventListener('mousedown', (event) => {
        const target = event.target;
        if (!panel.contains(target) && !button.contains(target))
            closePop(panel);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape')
            closePop(panel);
    });
    window.addEventListener('blur', () => closePop(panel));
}
// The less used toolbar actions live in this menu; picking one closes it.
const menuPanel = document.getElementById('menu-panel');
popup(document.getElementById('menu-btn'), menuPanel, async () => { });
menuPanel.addEventListener('click', (event) => {
    if (event.target.closest('button'))
        closePop(menuPanel);
});
popup(document.getElementById('qr-btn'), qrPanel, async () => {
    const qr = await api.pageQr();
    qrImage.hidden = !qr?.image;
    if (qr?.image) {
        qrImage.src = qr.image;
        await qrImage.decode(); // the panel is measured once it opens
    }
    qrText.textContent = !qr ? 'Open a web page to get its QR code.' : qr.image ? qr.url : 'This address is too long for a QR code.';
});
// ---- Zoom: a magnifier in the address bar while the page is not at 100%, and a bubble after every change ----
const zoomButton = document.getElementById('zoom-btn');
const zoomPanel = document.getElementById('zoom-panel');
const zoomText = document.getElementById('zoom-percent');
const ZOOM_SHOWN_MS = 1500;
let zoomPercent = 100;
let zoomTimer;
function drawZoom(percent) {
    zoomPercent = percent;
    zoomText.textContent = `${percent}%`;
    zoomButton.title = `Zoom: ${percent}%`;
    zoomButton.hidden = percent === 100 && zoomPanel.hidden; // stays while the bubble points at it
}
const keepZoom = () => clearTimeout(zoomTimer);
function closeZoomSoon() {
    keepZoom();
    if (!zoomPanel.matches(':hover'))
        zoomTimer = setTimeout(() => closePop(zoomPanel), ZOOM_SHOWN_MS);
}
// Opened with the magnifier it stays until something else is clicked, or the pointer has been on it and left.
popup(zoomButton, zoomPanel, async () => keepZoom());
zoomPanel.addEventListener('mouseenter', keepZoom);
zoomPanel.addEventListener('mouseleave', closeZoomSoon);
for (const action of ['in', 'out', 'reset']) {
    document.getElementById(`zoom-${action}`).addEventListener('click', () => api.zoom(action));
}
api.onZoom((percent) => {
    if (zoomPanel.hidden && !popupOpen()) {
        closeDownloads();
        zoomPanel.hidden = false;
        drawZoom(percent);
        placeUnder(zoomButton, zoomPanel);
        resizeChrome();
    }
    else
        drawZoom(percent);
    if (!zoomPanel.hidden)
        closeZoomSoon();
});
// ---- Media control center: every tab that played sound, with its player's controls ----
const mediaButton = document.getElementById('media-btn');
const mediaPanel = document.getElementById('media-panel');
const mediaList = document.getElementById('media-list');
const mediaEmpty = document.getElementById('media-empty');
const mediaRows = new Map();
let mediaTimer;
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
function mediaRow(tabId) {
    const command = (name, value) => {
        api.mediaCommand(tabId, name, value);
        setTimeout(() => void refreshMedia(), 300); // the page needs a moment to act on it
    };
    const button = (name, title, action) => {
        const b = document.createElement('button');
        b.className = 'small-btn';
        b.title = title;
        b.append(icon(name));
        b.addEventListener('click', () => (typeof action === 'string' ? command(action) : action()));
        return b;
    };
    const box = (className, ...children) => {
        const div = document.createElement('div');
        div.className = className;
        div.append(...children);
        return div;
    };
    const art = document.createElement('img');
    art.className = 'media-art';
    art.alt = '';
    const favicon = document.createElement('img');
    favicon.alt = '';
    favicon.addEventListener('error', () => (favicon.hidden = true));
    const host = span('media-host', '');
    const title = span('media-title', '');
    const artist = span('media-artist', '');
    const pip = button('pip', 'Picture in picture', 'pip');
    // For players without a picture, such as Spotify.
    const mini = button('pip', 'Mini player', () => {
        closePop(mediaPanel);
        api.openMiniPlayer(tabId);
    });
    const play = button('play', 'Play', 'playpause');
    play.classList.add('media-play');
    const previous = button('previous', 'Previous', 'previoustrack');
    const next = button('next', 'Next', 'nexttrack');
    const seek = document.createElement('input');
    seek.type = 'range';
    seek.className = 'media-seek';
    seek.min = '0';
    seek.step = 'any';
    seek.setAttribute('aria-label', 'Position');
    let dragging = false; // the refresh must not pull the thumb from under the pointer
    seek.addEventListener('pointerdown', () => (dragging = true));
    seek.addEventListener('change', () => {
        dragging = false;
        command('seekto', Number(seek.value));
    });
    // Clicking the song goes to its tab.
    const info = box('media-info', box('media-source', favicon, host), title, artist);
    info.title = 'Go to this tab';
    info.addEventListener('click', () => {
        closePop(mediaPanel);
        api.activateTab(tabId);
    });
    const root = box('media-item', box('media-top', art, info, box('media-side', pip, mini, play)), box('media-controls', previous, button('rewind', 'Back 10 seconds', 'seekbackward'), seek, button('fastforward', 'Forward 10 seconds', 'seekforward'), next));
    const update = (media) => {
        if (art.dataset.src !== media.artwork)
            art.src = art.dataset.src = media.artwork;
        art.hidden = !media.artwork;
        if (favicon.dataset.src !== (media.favicon ?? '')) {
            favicon.hidden = !media.favicon;
            favicon.src = favicon.dataset.src = media.favicon ?? '';
        }
        host.textContent = media.host;
        title.textContent = media.title || media.host;
        artist.textContent = media.artist;
        play.replaceChildren(icon(media.playing ? 'pause' : 'play'));
        play.title = media.playing ? 'Pause' : 'Play';
        previous.disabled = !media.canPrevious;
        next.disabled = !media.canNext;
        pip.hidden = !media.canPip;
        mini.hidden = media.canPip;
        seek.disabled = !media.duration; // a live stream has no end to seek within
        seek.max = String(media.duration || 1);
        if (!dragging)
            seek.value = String(media.time);
        seek.title = media.duration ? `${clock(media.time)} / ${clock(media.duration)}` : 'Live';
    };
    return { root, update };
}
async function refreshMedia() {
    const list = await api.listMedia().catch(() => []); // the panel still opens, saying nothing is playing
    const shown = new Set(list.map((m) => m.tabId));
    for (const id of mediaRows.keys())
        if (!shown.has(id))
            mediaRows.delete(id);
    const roots = list.map((media) => {
        const row = mediaRows.get(media.tabId) ?? mediaRow(media.tabId);
        mediaRows.set(media.tabId, row);
        row.update(media);
        return row.root;
    });
    // Only when the list changed: moving a row would drop a drag on its slider.
    if (roots.length !== mediaList.children.length || roots.some((root, i) => mediaList.children[i] !== root))
        mediaList.replaceChildren(...roots);
    mediaEmpty.hidden = roots.length > 0;
    if (!mediaPanel.hidden)
        resizeChrome();
}
const glassAccess = document.getElementById('glass-access');
const glassStatus = document.getElementById('glass-status');
async function showGlassAccess(status) {
    const now = status ?? (await api.miniGlassStatus());
    glassAccess.hidden = now === 'granted';
    glassStatus.textContent = now === 'not-determined' ? 'Not asked yet' : 'Not allowed';
    if (!mediaPanel.hidden)
        resizeChrome();
}
document.getElementById('glass-allow').addEventListener('click', async () => showGlassAccess(await api.allowMiniGlass()));
popup(mediaButton, mediaPanel, async () => {
    void showGlassAccess();
    await refreshMedia();
    clearInterval(mediaTimer);
    mediaTimer = setInterval(() => (mediaPanel.hidden ? clearInterval(mediaTimer) : void refreshMedia()), 1000);
});
// A round mark with the profile's first letter, in its colour.
const avatar = (profile) => span(`avatar c-${profile.color}`, (Array.from(profile.name)[0] ?? '?').toUpperCase());
let shownProfile = '';
function showProfile(profile) {
    const key = profile ? `${profile.color} ${profile.name}` : '';
    if (key === shownProfile)
        return;
    shownProfile = key;
    profileBadge.hidden = !profile;
    profileBadge.className = `profile-badge c-${profile?.color ?? 'blue'}`;
    profileBadge.replaceChildren(...(profile ? [avatar(profile), span('row-title', profile.name)] : []));
    // The same colour runs along the top of the window.
    document.body.classList.remove(...GROUP_COLOR_NAMES.map((c) => `profile-${c}`));
    if (profile)
        document.body.classList.add(`profile-${profile.color}`);
}
const profileEdit = document.getElementById('profile-edit');
const profileRename = document.getElementById('profile-rename');
const profileColors = document.getElementById('profile-colors');
const profileDelete = document.getElementById('profile-delete');
let editedProfile = null;
let currentId = '';
function showEditor(profile) {
    editedProfile = profile && { ...profile };
    profileEdit.hidden = !profile;
    profilesList.hidden = !!profile;
    profilesForm.hidden = !!profile;
    profilesNote.textContent = profile ? '' : 'Each profile has its own logins, history, favorites and settings.';
    if (profile) {
        profileRename.value = profile.name;
        profileDelete.hidden = !profile.id || profile.id === currentId;
        profileColors.replaceChildren(...GROUP_COLOR_NAMES.map((color) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = color === profile.color ? 'choice selected' : 'choice';
            button.title = color;
            button.append(span(`dot c-${color}`, ''));
            button.addEventListener('click', () => {
                if (editedProfile)
                    editedProfile.color = color;
                for (const other of profileColors.children)
                    other.classList.toggle('selected', other === button);
            });
            return button;
        }));
    }
    resizeChrome();
}
async function fillProfiles() {
    const { current, profiles } = await api.listProfiles();
    currentId = current;
    profilesList.replaceChildren(...profiles.map((profile) => {
        const row = document.createElement('div');
        row.className = 'profile-row';
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'row';
        open.disabled = profile.id === current;
        if (open.disabled)
            row.classList.add('current');
        open.append(avatar(profile), span('row-text', profile.name), span('row-url', open.disabled ? 'This window' : 'Open'));
        open.addEventListener('click', () => {
            closePop(profilesPanel);
            void api.openProfile(profile.id);
        });
        const edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'small-btn';
        edit.title = `Edit ${profile.name}`;
        edit.append(icon('edit'));
        // The list is replaced here, so this must not count as a click outside the panel.
        edit.addEventListener('click', () => showEditor(profile));
        row.append(open, edit);
        return row;
    }));
    profileInput.value = '';
    showEditor(null);
}
popup(document.getElementById('profiles-btn'), profilesPanel, fillProfiles);
profilesForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const error = await api.addProfile(profileInput.value);
    if (!error)
        return closePop(profilesPanel);
    profilesNote.textContent = error;
    resizeChrome();
});
// Back to the list after a change, or the reason it did not happen.
async function afterEdit(error) {
    if (!error)
        return fillProfiles();
    profilesNote.textContent = error;
    resizeChrome();
}
profileEdit.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (editedProfile)
        await afterEdit(await api.updateProfile({ ...editedProfile, name: profileRename.value }));
});
profileDelete.addEventListener('click', async () => {
    if (editedProfile)
        await afterEdit(await api.removeProfile(editedProfile.id));
});
document.getElementById('profile-cancel').addEventListener('click', () => showEditor(null));
// ---- Command palette: one box for tabs, commands and history ----
const paletteInput = document.getElementById('palette-input');
const paletteList = document.getElementById('palette-list');
const PALETTE_ROWS = 9;
const mod = api.isMac ? '⌘' : 'Ctrl+';
function paletteCommands() {
    const state = lastState;
    const command = (title, name, run, hint = '', words = []) => ({ icon: name, title, hint, words, run });
    return [
        command('New tab', 'plus', () => api.newTab(), `${mod}T`),
        command('New incognito window', 'incognito', () => api.newIncognito(), `${mod}⇧N`, ['private']),
        command(state?.split ? 'Close split view' : 'Split view', 'split', () => api.toggleSplit(), `${mod}\\`, ['side by side', 'two pages', 'dual']),
        command('Show history', 'clock', () => openPanel(), api.isMac ? '⌘Y' : 'Ctrl+H'),
        command('Settings', 'sliders', () => api.openSettings(), '', ['preferences', 'options']),
        command('Downloads', 'download', () => openDownloads(), '', ['files']),
        command(state?.adblock ? 'Turn off the ad blocker' : 'Turn on the ad blocker', 'shield', () => api.toggleAdblock(), '', ['ads', 'block']),
        command(state?.waBlurChat ? 'Show WhatsApp chats' : 'Blur WhatsApp chats', 'lock', () => api.setWaPrivacy('chat', !state?.waBlurChat), '', ['privacy', 'whatsapp', 'blur']),
        command(state?.waShowNames ? 'Blur WhatsApp names too' : 'Show WhatsApp names', 'user', () => api.setWaPrivacy('names', !state?.waShowNames), '', ['privacy', 'whatsapp', 'blur', 'sender', 'name']),
        command(state?.waBlurProfile ? 'Show WhatsApp profiles' : 'Blur WhatsApp profiles', 'user', () => api.setWaPrivacy('profile', !state?.waBlurProfile), '', ['privacy', 'whatsapp', 'blur', 'photo']),
        command(state?.isActivePinned ? 'Unpin this page' : 'Pin this page', 'star', () => api.togglePin(), `${mod}D`, ['favorite', 'bookmark']),
        command('Reload page', 'reload', () => api.reload(), `${mod}R`, ['refresh']),
        command('Go back', 'back', () => api.back(), `${mod}[`),
        command('Go forward', 'forward', () => api.forward(), `${mod}]`),
        command('Go to the home page', 'home', () => api.home(), `${mod}⇧H`),
        command('Developer tools', 'code', () => api.toggleDevTools(), 'F12', ['inspect', 'console']),
        command('Memory usage', 'memory', () => api.showMemory(), '', ['ram']),
    ];
}
// Tabs, commands and, once something is typed, history; then what was typed as a search or an address.
let paletteItems = [];
let paletteSelected = 0;
let paletteAsk = 0; // the newest history lookup; an older answer arriving late is dropped
function paletteTabs(typed) {
    const state = lastState;
    if (!state)
        return [];
    return state.tabs.flatMap((tab) => {
        const label = tab.title || tab.url;
        const here = tab.id === state.activeId;
        const items = [{ icon: 'globe', favicon: tab.favicon, title: label, detail: tab.url, hint: here ? 'This tab' : 'Tab', words: [tab.url], tab: true, run: () => api.activateTab(tab.id) }];
        // Splitting is offered for every other tab, once something is typed ("split" lists them).
        if (typed && !here && !state.split)
            items.push({ icon: 'split', title: `Split view with ${label}`, detail: tab.url, words: ['split', 'side by side'], run: () => api.toggleSplit(tab.id) });
        return items;
    });
}
function drawPalette() {
    const rows = paletteItems.map((item, index) => {
        const row = document.createElement('div');
        row.className = index === paletteSelected ? 'row selected' : 'row';
        row.setAttribute('role', 'option');
        row.addEventListener('mousemove', () => {
            if (paletteSelected === index)
                return;
            paletteList.children[paletteSelected]?.classList.remove('selected');
            paletteSelected = index;
            row.classList.add('selected');
        });
        row.addEventListener('click', () => runPalette(item));
        const symbol = item.favicon ? favicon(`palette${item.favicon}`, item.favicon, '') : icon(item.icon);
        row.append(menuIcon(symbol), menuText(item.title, item.detail ?? ''));
        if (item.hint)
            row.append(span('row-hint', item.hint));
        return row;
    });
    paletteList.replaceChildren(...rows);
    paletteList.children[paletteSelected]?.scrollIntoView({ block: 'nearest' });
    resizeChrome();
}
function showPalette(local, history) {
    const query = paletteInput.value.trim();
    const pages = history.map((entry) => ({ icon: 'clock', favicon: entry.favicon, title: entry.title || entry.url, detail: entry.url, hint: 'History', words: [], run: () => api.navigate(entry.url) }));
    const found = [...local, ...pages].slice(0, PALETTE_ROWS - (query ? 1 : 0));
    if (query)
        found.push({ icon: 'search', title: `Search or open “${query}”`, hint: 'Enter', words: [], run: () => api.navigate(query) });
    paletteItems = found;
    paletteSelected = 0;
    drawPalette();
}
async function refreshPalette() {
    const ask = ++paletteAsk;
    const query = paletteInput.value.trim();
    const all = [...paletteTabs(query !== ''), ...paletteCommands()];
    // With nothing typed, a few tabs and then the commands; the rest of the tabs are a keystroke away.
    const base = query ? all : [...all.filter((i) => i.tab).slice(0, 4), ...all.filter((i) => !i.tab)];
    const order = await api.rankPalette(query, base.map((item) => [item.title, ...item.words]));
    if (ask !== paletteAsk || paletteBox.hidden)
        return;
    const local = order.map((i) => base[i]).filter((item) => !!item);
    showPalette(local, []); // what is here already shows, history follows
    if (!query)
        return;
    const history = await api.searchHistory(query).catch(() => []);
    if (ask === paletteAsk && !paletteBox.hidden)
        showPalette(local, history.slice(0, 5));
}
function openPalette() {
    closePanel();
    closeEditor();
    closeDropdown();
    closeFavmenu();
    hidePreview();
    closeFind();
    for (const popup of [menuPanel, qrPanel, zoomPanel, profilesPanel, mediaPanel, updatePanel])
        closePop(popup);
    closeDownloads();
    paletteBox.hidden = false;
    paletteInput.value = '';
    void refreshPalette();
    paletteInput.focus();
}
function closePalette() {
    if (paletteBox.hidden)
        return;
    paletteBox.hidden = true;
    paletteAsk++;
    resizeChrome();
}
function runPalette(item) {
    if (!item)
        return;
    closePalette();
    api.focusPage(); // an action that wants the keyboard (a new tab's address bar) takes it back
    item.run();
}
paletteInput.addEventListener('input', () => void refreshPalette());
paletteInput.addEventListener('keydown', (event) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step) {
        event.preventDefault();
        paletteSelected = (paletteSelected + step + paletteItems.length) % Math.max(1, paletteItems.length);
        drawPalette();
    }
    else if (event.key === 'Enter') {
        event.preventDefault();
        runPalette(paletteItems[paletteSelected]);
    }
    else if (event.key === 'Escape') {
        closePalette();
        api.focusPage();
    }
});
document.addEventListener('mousedown', (event) => {
    if (!paletteBox.contains(event.target))
        closePalette();
});
window.addEventListener('blur', closePalette);
api.onShowPalette(() => (paletteBox.hidden ? openPalette() : closePalette()));
