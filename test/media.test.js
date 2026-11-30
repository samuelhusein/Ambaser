const test = require('node:test');
const assert = require('node:assert/strict');
const { parseMedia } = require('../dist/shared/media');

test('parseMedia keeps a well-formed report', () => {
  const media = parseMedia({ title: 'Love and Shine', artist: 'Someone', artwork: 'https://i.example/a.jpg', playing: true, duration: 200, time: 90, canPrevious: true, canNext: true, canPip: false, volume: 0.4 });
  assert.deepEqual(media, { title: 'Love and Shine', artist: 'Someone', artwork: 'https://i.example/a.jpg', playing: true, duration: 200, time: 90, canPrevious: true, canNext: true, canPip: false, volume: 0.4 });
});

test('parseMedia rejects junk and unsafe artwork', () => {
  assert.equal(parseMedia(null), null);
  assert.equal(parseMedia('x'), null);
  const media = parseMedia({ title: 5, artwork: 'javascript:alert(1)', playing: 'yes', duration: Infinity, time: 50, canNext: 1 });
  assert.equal(media.title, '');
  assert.equal(media.artwork, '');
  assert.equal(media.playing, false);
  assert.equal(media.duration, 0);
  assert.equal(media.time, 0); // never past the end
  assert.equal(media.canNext, false);
  for (const volume of [undefined, '1', NaN, -0.1, 1.1]) assert.equal(parseMedia({ volume }).volume, null);
  assert.equal(parseMedia({ volume: 0 }).volume, 0); // muted, not missing
  assert.equal(parseMedia({ title: 'a'.repeat(1000) }).title.length, 300);
});
