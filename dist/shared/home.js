"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_HOME = exports.RECENT_COUNTS = void 0;
exports.parseHome = parseHome;
exports.changeHome = changeHome;
exports.RECENT_COUNTS = [3, 6, 12];
exports.DEFAULT_HOME = { name: '', clock: true, search: true, pinned: true, recent: true, shortcuts: true, recentCount: 6 };
const TOGGLES = ['clock', 'search', 'pinned', 'recent', 'shortcuts'];
// Anything that is not understood falls back to what the page did before it could be set.
function parseHome(input) {
    const raw = (typeof input === 'object' && input !== null ? input : {});
    const home = { ...exports.DEFAULT_HOME };
    for (const key of TOGGLES)
        if (typeof raw[key] === 'boolean')
            home[key] = raw[key];
    // Shown in the page as plain text; control characters and a long name have no use there.
    if (typeof raw.name === 'string')
        home.name = raw.name.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 30);
    if (exports.RECENT_COUNTS.includes(raw.recentCount))
        home.recentCount = raw.recentCount;
    return home;
}
// A change asked for by the page: "?clock=0&name=Sam". Only the keys given change.
function changeHome(current, query) {
    const next = { ...current };
    for (const key of TOGGLES)
        if (query.has(key))
            next[key] = query.get(key) === '1';
    if (query.has('name'))
        next.name = query.get('name');
    if (query.has('recentCount'))
        next.recentCount = Number(query.get('recentCount'));
    return parseHome(next);
}
