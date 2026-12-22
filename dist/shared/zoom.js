"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.shownZoom = exports.parsePinch = exports.MAX_PINCH = exports.ZOOM_STEPS = void 0;
exports.nextZoom = nextZoom;
// Page zoom goes through the same steps as Chrome's, in percent.
exports.ZOOM_STEPS = [25, 33, 50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300, 400, 500];
exports.MAX_PINCH = 5; // how far a trackpad pinch magnifies
// The zoom after this action, in percent. A zoom between two steps goes to the nearest one in that direction.
function nextZoom(percent, action) {
    if (action === 'reset')
        return 100;
    const now = Math.round(percent);
    if (action === 'in')
        return exports.ZOOM_STEPS.find((step) => step > now) ?? exports.ZOOM_STEPS[exports.ZOOM_STEPS.length - 1];
    return exports.ZOOM_STEPS.filter((step) => step < now).pop() ?? exports.ZOOM_STEPS[0];
}
// What a page reports as its pinch, made safe: 1 is not magnified.
const parsePinch = (scale) => typeof scale === 'number' && Number.isFinite(scale) ? Math.min(exports.MAX_PINCH, Math.max(1, scale)) : 1;
exports.parsePinch = parsePinch;
// What the address bar shows: the page zoom and the pinch together.
const shownZoom = (factor, pinch) => Math.round(factor * pinch * 100);
exports.shownZoom = shownZoom;
