const test = require('node:test');
const assert = require('node:assert/strict');
const { nextZoom, parsePinch, shownZoom, ZOOM_STEPS } = require('../dist/shared/zoom');

test('nextZoom walks the steps and stops at both ends', () => {
  assert.equal(nextZoom(100, 'in'), 110);
  assert.equal(nextZoom(100, 'out'), 90);
  assert.equal(nextZoom(500, 'in'), 500);
  assert.equal(nextZoom(25, 'out'), 25);
  assert.equal(nextZoom(300, 'reset'), 100);
  for (let i = 1; i < ZOOM_STEPS.length; i++) {
    assert.equal(nextZoom(ZOOM_STEPS[i - 1], 'in'), ZOOM_STEPS[i]);
    assert.equal(nextZoom(ZOOM_STEPS[i], 'out'), ZOOM_STEPS[i - 1]);
  }
});

test('nextZoom from between two steps, and from a factor that is not exact', () => {
  assert.equal(nextZoom(120, 'in'), 125);
  assert.equal(nextZoom(120, 'out'), 110);
  assert.equal(nextZoom(109.99999, 'in'), 125);
  assert.equal(nextZoom(110.00001, 'out'), 100);
});

test('parsePinch only lets sane numbers through', () => {
  assert.equal(parsePinch(1.5), 1.5);
  assert.equal(parsePinch(99), 5);
  assert.equal(parsePinch(0.2), 1);
  for (const bad of [NaN, Infinity, '2', null, undefined, {}]) assert.equal(parsePinch(bad), 1);
});

test('shownZoom combines page zoom and pinch', () => {
  assert.equal(shownZoom(1, 1), 100);
  assert.equal(shownZoom(1.1, 1), 110);
  assert.equal(shownZoom(0.5, 3), 150);
});
