const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { parseAppearance, THEMES } = require('../dist/shared/appearance');
const dft = { mode: 'dark', theme: 'default', wallpaper: 'daily' };

test('parseAppearance keeps valid choices and replaces the rest', () => {
  assert.deepEqual(parseAppearance({ mode: 'light', theme: 'rose', wallpaper: 'none' }), { mode: 'light', theme: 'rose', wallpaper: 'none' });
  assert.deepEqual(parseAppearance({ mode: 'x', theme: '__proto__', wallpaper: 'nope' }), dft);
  assert.deepEqual(parseAppearance(null), dft);
});

test('every page has the same colours for every theme', () => {
  const read = (page) => readFileSync(join(__dirname, '../src', page), 'utf8').match(/^:root.*\{ --g1:.*$/gm);
  const themes = read('renderer/style.css');
  assert.equal(themes.length, THEMES.length);
  assert.deepEqual(read('home/home.css'), themes);
  assert.deepEqual(read('mini-player/mini-player.css'), themes);
});
