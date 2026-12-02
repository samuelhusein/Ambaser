const test = require('node:test');
const assert = require('node:assert/strict');
const { score, rank } = require('../dist/shared/palette');

test('no match is 0, anything matches an empty query', () => {
  assert.equal(score('zzz', 'New tab'), 0);
  assert.ok(score('', 'New tab') > 0);
});

test('the start beats a word beats the inside beats scattered letters', () => {
  const start = score('new', 'New tab');
  const word = score('tab', 'New tab');
  const inside = score('ew', 'New tab');
  const spread = score('nt', 'New tab');
  assert.ok(start > word && word > inside && inside > spread && spread > 0);
});

test('letters in order find a command, out of order do not', () => {
  assert.ok(score('nit', 'New incognito tab') > 0);
  assert.equal(score('tin', 'New tab'), 0);
});

test('rank sorts by the best text of each item and drops the rest', () => {
  const items = [{ a: 'Settings', b: '' }, { a: 'History', b: 'past pages' }, { a: 'Reload', b: '' }];
  const ranked = rank('hist', items, (i) => [i.a, i.b]);
  assert.deepEqual(ranked.map((r) => r.item.a), ['History']);
  assert.equal(rank('', items, (i) => [i.a]).length, 3);
});
