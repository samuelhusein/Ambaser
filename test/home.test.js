const test = require('node:test');
const assert = require('node:assert/strict');
const { parseHome, changeHome, DEFAULT_HOME } = require('../dist/shared/home');

test('anything that is not understood gives the page as it was', () => {
  assert.deepEqual(parseHome(null), DEFAULT_HOME);
  assert.deepEqual(parseHome({ clock: 'no', recentCount: 7, name: 5 }), DEFAULT_HOME);
});

test('the name is cleaned and cut short', () => {
  assert.equal(parseHome({ name: '  Sam\u0000\n ' }).name, 'Sam');
  assert.equal(parseHome({ name: 'x'.repeat(100) }).name.length, 30);
});

test('a change touches only the keys it names', () => {
  const next = changeHome(DEFAULT_HOME, new URLSearchParams('clock=0&recentCount=12'));
  assert.equal(next.clock, false);
  assert.equal(next.recentCount, 12);
  assert.equal(next.search, true);
  assert.equal(changeHome(next, new URLSearchParams('clock=1')).clock, true);
  assert.equal(changeHome(next, new URLSearchParams('recentCount=5')).recentCount, 6); // not one of the choices
});
