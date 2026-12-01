"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setSystemMuted = exports.setSystemVolume = void 0;
exports.readSound = readSound;
// The computer's own output volume, for the mini player. macOS only: elsewhere reading it gives null and the
// mini player keeps to the player's volume.
const child_process_1 = require("child_process");
const run = (script) => new Promise((resolve, reject) => (0, child_process_1.execFile)('/usr/bin/osascript', ['-e', script], { timeout: 3000 }, (err, out) => (err ? reject(err) : resolve(out))));
async function readSound() {
    if (process.platform !== 'darwin')
        return null;
    const out = await run('get volume settings').catch(() => '');
    const volume = /output volume:(\d+)/.exec(out); // "missing value" for outputs without a volume, such as some screens
    return volume ? { volume: Number(volume[1]) / 100, muted: out.includes('output muted:true') } : null;
}
// A slider sends many changes: one runs at a time, and only the newest of those waiting follows it.
let next = null;
let busy = null;
function apply(script) {
    next = script;
    busy ??= (async () => {
        while (next) {
            const now = next;
            next = null;
            await run(now).catch((err) => console.error(`volume: ${err.message}`));
        }
        busy = null;
    })();
    return busy;
}
// Turning it up or down also unmutes, as the volume keys do.
const setSystemVolume = (volume) => apply(`set volume output volume ${Math.round(Math.min(Math.max(volume, 0), 1) * 100)} without output muted`);
exports.setSystemVolume = setSystemVolume;
const setSystemMuted = (muted) => apply(`set volume ${muted ? 'with' : 'without'} output muted`);
exports.setSystemMuted = setSystemMuted;
