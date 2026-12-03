"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GROUP_ICONS = exports.GROUP_COLORS = void 0;
exports.moveToGroup = moveToGroup;
exports.patchGroup = patchGroup;
exports.pinTab = pinTab;
exports.placeTab = placeTab;
exports.reviveGroups = reviveGroups;
exports.GROUP_COLORS = ['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan'];
exports.GROUP_ICONS = ['none', 'star', 'briefcase', 'book', 'code', 'play', 'cart', 'heart'];
// Moves a tab into a group (or out, with null), keeping the members of every group next to each other.
function moveToGroup(tabs, tab, groupId) {
    const from = tabs.indexOf(tab);
    const old = tab.groupId;
    if (from === -1 || old === groupId)
        return;
    tabs.splice(from, 1);
    tab.groupId = groupId;
    const lastOf = (id) => (id === null ? -1 : tabs.map((t) => t.groupId).lastIndexOf(id));
    // Join the end of the new group; otherwise step past the old one; otherwise stay put.
    const anchor = lastOf(groupId) !== -1 ? lastOf(groupId) : lastOf(old);
    tabs.splice(anchor === -1 ? from : anchor + 1, 0, tab);
}
// Applies only the valid fields of an untrusted change request.
function patchGroup(group, patch) {
    if (typeof patch !== 'object' || patch === null)
        return;
    const { name, color, icon, collapsed } = patch;
    if (typeof name === 'string')
        group.name = name.slice(0, 30);
    if (exports.GROUP_COLORS.includes(color))
        group.color = color;
    if (exports.GROUP_ICONS.includes(icon))
        group.icon = icon;
    if (typeof collapsed === 'boolean')
        group.collapsed = collapsed;
}
// Pinned tabs are the first ones in the strip and are never in a group. Pinning puts a tab after the other pinned
// ones; unpinning puts it before the first loose one.
function pinTab(tabs, tab, pinned) {
    const from = tabs.indexOf(tab);
    if (from === -1 || !!tab.pinned === pinned)
        return;
    tabs.splice(from, 1);
    tab.pinned = pinned;
    tab.groupId = null;
    tabs.splice(tabs.filter((t) => t.pinned).length, 0, tab);
}
// Drag and drop: puts a tab next to the target and into the target's group. No target means the end, ungrouped.
// A pinned tab stays among the pinned ones and a loose one after them.
function placeTab(tabs, tab, target, after) {
    const from = tabs.indexOf(tab);
    if (from === -1 || tab === target)
        return;
    tabs.splice(from, 1);
    const same = target !== null && !!target.pinned === !!tab.pinned;
    tab.groupId = same ? target.groupId : null;
    // Dropped on the other side, or past the end while pinned: it goes to where the two sides meet.
    const meet = tabs.filter((t) => t.pinned).length;
    const at = same ? tabs.indexOf(target) + (after ? 1 : 0) : target || tab.pinned ? meet : tabs.length;
    tabs.splice(at, 0, tab);
}
// Rebuilds saved (untrusted) groups for the restored tabs, under fresh ids. Keyed by the saved id.
function reviveGroups(saved, used, newId) {
    const groups = new Map();
    for (const item of Array.isArray(saved) ? saved : []) {
        if (!used.includes(item?.id) || groups.has(item.id))
            continue;
        const group = { id: newId(), name: '', color: 'grey', icon: 'none', collapsed: false };
        patchGroup(group, item);
        groups.set(item.id, group);
    }
    return groups;
}
