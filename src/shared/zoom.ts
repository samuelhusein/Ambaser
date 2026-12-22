// Page zoom goes through the same steps as Chrome's, in percent.
export const ZOOM_STEPS = [25, 33, 50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300, 400, 500];
export const MAX_PINCH = 5; // how far a trackpad pinch magnifies

export type ZoomAction = 'in' | 'out' | 'reset';

// The zoom after this action, in percent. A zoom between two steps goes to the nearest one in that direction.
export function nextZoom(percent: number, action: ZoomAction): number {
  if (action === 'reset') return 100;
  const now = Math.round(percent);
  if (action === 'in') return ZOOM_STEPS.find((step) => step > now) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1];
  return ZOOM_STEPS.filter((step) => step < now).pop() ?? ZOOM_STEPS[0];
}

// What a page reports as its pinch, made safe: 1 is not magnified.
export const parsePinch = (scale: unknown): number =>
  typeof scale === 'number' && Number.isFinite(scale) ? Math.min(MAX_PINCH, Math.max(1, scale)) : 1;

// What the address bar shows: the page zoom and the pinch together.
export const shownZoom = (factor: number, pinch: number): number => Math.round(factor * pinch * 100);
