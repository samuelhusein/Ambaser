"use strict";
// Matching for the command palette. No Electron imports so it can be unit tested.
Object.defineProperty(exports, "__esModule", { value: true });
exports.score = score;
exports.rank = rank;
// 0 when the text does not match. Otherwise bigger is better: the text starting with what was typed beats a
// word starting with it, which beats it somewhere inside, which beats its letters spread out in order.
function score(query, text) {
    const q = query.trim().toLowerCase();
    const t = text.toLowerCase();
    if (!q)
        return 1;
    const at = t.indexOf(q);
    if (at === 0)
        return 1000 - t.length;
    if (at > 0)
        return (/[\s/._-]/.test(t[at - 1]) ? 800 : 600) - at;
    // Every letter in order: "nit" finds "New incognito tab". Tighter is better.
    let from = 0;
    let first = -1;
    let last = 0;
    for (const letter of q) {
        const found = t.indexOf(letter, from);
        if (found === -1)
            return 0;
        if (first === -1)
            first = found;
        last = found;
        from = found + 1;
    }
    return Math.max(1, 300 - (last - first));
}
// The best matches first; ties keep their order. Each item may be found by more than one text.
function rank(query, items, texts) {
    return items
        .map((item) => ({ item, score: Math.max(0, ...texts(item).map((text) => score(query, text))) }))
        .filter((r) => r.score > 0)
        .sort((a, b) => b.score - a.score);
}
