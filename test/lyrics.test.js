const test = require('node:test');
const assert = require('node:assert/strict');
const { pickLyrics } = require('../dist/shared/lyrics');

test('timed lines are read in order, with repeats and without tags', () => {
  const syncedLyrics = '[ar:Someone]\n[01:02.50] third\n[00:05.00]first\r\n[00:10][00:20.25] again\nno time';
  assert.deepEqual(pickLyrics([{ duration: 100, syncedLyrics }], 100), [
    { time: 5, text: 'first' },
    { time: 10, text: 'again' },
    { time: 20.25, text: 'again' },
    { time: 62.5, text: 'third' },
  ]);
});

test('timed lyrics win over plain ones, then the closest length', () => {
  const song = (duration, text) => ({ duration, syncedLyrics: `[00:01.00]${text}` });
  const results = [{ duration: 200, plainLyrics: 'plain' }, song(202, 'near'), song(201, 'nearest'), song(240, 'other version')];
  assert.equal(pickLyrics(results, 200)[0].text, 'nearest');
  assert.deepEqual(pickLyrics([{ duration: 200, plainLyrics: 'one\n\ntwo', syncedLyrics: null }], 200), [
    { time: null, text: 'one' },
    { time: null, text: '' },
    { time: null, text: 'two' },
  ]);
});

test('another version, an unknown length and junk', () => {
  assert.deepEqual(pickLyrics([{ duration: 240, plainLyrics: 'x' }, { plainLyrics: 'x' }], 200), []);
  assert.equal(pickLyrics([{ duration: 240, plainLyrics: 'x' }], 0)[0].text, 'x'); // a player that gives no length
  for (const junk of [null, 'x', {}, [], [null, 5, 'x'], [{ duration: 200, syncedLyrics: 5, plainLyrics: ['x'] }], [{ duration: 200, instrumental: true, plainLyrics: '' }]]) {
    assert.deepEqual(pickLyrics(junk, 200), []);
  }
  assert.equal(pickLyrics([{ duration: 1, plainLyrics: 'a\n'.repeat(5000) }], 1).length, 500);
});
