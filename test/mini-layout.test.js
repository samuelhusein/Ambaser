const test = require('node:test');
const assert = require('node:assert/strict');
const { corner, fit, sizeFor } = require('../dist/shared/mini-layout');

const SIZES = [{ width: 440, height: 112 }, { width: 240, height: 242 }, { width: 180, height: 180 }];
const screen = { x: 0, y: 0, width: 1536, height: 816 };
const left = { x: -1366, y: 0, width: 1366, height: 720 }; // a second screen on the left

test('a pulled edge changes size only a little past halfway to the next one', () => {
  // From the cover alone (180) to the upright size (240): halfway is 210.
  assert.equal(sizeFor(SIZES, 2, 180 + 30), 2);
  assert.equal(sizeFor(SIZES, 2, 180 + 45), 1);
  // From upright (240) to large (440): halfway is 340.
  assert.equal(sizeFor(SIZES, 1, 240 + 100), 1);
  assert.equal(sizeFor(SIZES, 1, 240 + 110), 0);
  // Back down the same way.
  assert.equal(sizeFor(SIZES, 0, 440 - 100), 0);
  assert.equal(sizeFor(SIZES, 0, 440 - 110), 1);
});

test('a quick pull goes straight to the size it asks for', () => {
  assert.equal(sizeFor(SIZES, 2, 180 + 300), 0);
  assert.equal(sizeFor(SIZES, 0, 440 - 400), 2);
});

test('a hand that wavers at halfway does not flip between sizes', () => {
  let level = 1;
  for (const wanted of [338, 342, 336, 344, 339]) level = sizeFor(SIZES, level, wanted);
  assert.equal(level, 1);
});

test('a dropped player goes to the nearer corner, or the one it was flicked towards', () => {
  const size = SIZES[1];
  assert.deepEqual(corner({ x: 100, y: 500 }, { x: 110, y: 510 }, screen, size), { x: 24, y: 816 - 242 - 24 });
  assert.deepEqual(corner({ x: 700, y: 200 }, { x: 760, y: 200 }, screen, size), { x: 1536 - 240 - 24, y: 24 });
});

test('a player kept for a screen on the left stays on it', () => {
  const size = SIZES[1];
  assert.deepEqual(corner({ x: -264, y: 454 }, { x: -264, y: 454 }, left, size), { x: -264, y: 720 - 242 - 24 });
  assert.deepEqual(fit({ x: 5000, y: -50 }, left, size), { x: -240, y: 0 });
});
