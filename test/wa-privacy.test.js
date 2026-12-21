const test = require('node:test');
const assert = require('node:assert/strict');
const { isWhatsApp, placeWaButton, waButtonCss, waPrivacyCss, WA_NAME_ATTR, WA_NAMES_ATTR } = require('../dist/shared/wa-privacy');

test('only web.whatsapp.com is WhatsApp', () => {
  assert.equal(isWhatsApp('https://web.whatsapp.com/'), true);
  assert.equal(isWhatsApp('https://web.whatsapp.com/send?phone=1'), true);
  assert.equal(isWhatsApp('https://whatsapp.com/'), false);
  assert.equal(isWhatsApp('https://evil.com/web.whatsapp.com'), false);
  assert.equal(isWhatsApp('not a url'), false);
});

test('the lock button is kept above the page', () => {
  const css = waButtonCss();
  assert.match(css, /#ambaser-wa-privacy/);
  assert.match(css, /position: fixed !important/);
  assert.match(css, /z-index: 2147483647 !important/);
  assert.match(css, /#1c1e22/);
  assert.doesNotMatch(css, /#fff/);
});

test('both blurs sit in one sheet and wait for an attribute on the page', () => {
  const css = waPrivacyCss();
  assert.match(css, /html\[data-ambaser-blur-chat\]/);
  assert.match(css, /html\[data-ambaser-blur-profile\]/);
  assert.doesNotMatch(css, /(^|\n)#pane-side/);
  assert.doesNotMatch(css, /(^|\n)#main /);
});

test('the privacy button stays on screen, and a broken place uses the default corner', () => {
  assert.deepEqual(placeWaButton(20, 96, 1200, 800), { right: 20, bottom: 96 });
  assert.deepEqual(placeWaButton(-40, 9000, 400, 300), { right: 8, bottom: 248 });
  assert.deepEqual(placeWaButton('nope', null, 400, 300), { right: 20, bottom: 96 });
});

test('chat blur covers the name and the preview, not the whole row', () => {
  const css = waPrivacyCss().split('html[data-ambaser-blur-profile]')[0];
  assert.match(css, /#ambaser-wa-privacy/);
  assert.match(css, /#pane-side/);
  assert.match(css, /\[role="row"\]/);
  assert.match(css, /span\[dir\]/);
  assert.match(css, /span\[title\]/);
  assert.match(css, /#main \[data-id\]:not\(:has\(\[data-id\]\)\)/);
  assert.match(css, /footer \[data-id\]/);
  assert.match(css, /text-shadow/);
  assert.match(css, /#main :is\(img, video\)/);
  assert.match(css, /data-emoji/);
  assert.match(css, /:hover/);
  assert.match(css, /:focus-within/);
  assert.equal(css.includes('drawer-right'), false);
  assert.doesNotMatch(css, /\[role="row"\]:not\(\[aria-hidden="true"\]\):not\(:has\(\[role="row"\]\)\) \{/);
});

test('profile blur covers photos and backgrounds, not emoji inside the text or message bubbles', () => {
  const css = waPrivacyCss().slice(waPrivacyCss().indexOf('html[data-ambaser-blur-profile]'));
  assert.match(css, /conversation-header/);
  assert.match(css, /blur\(14px\)/);
  assert.match(css, /#main ~ div/);
  assert.match(css, /url\(/);
  assert.match(css, /data-emoji/);
  assert.match(css, /foreignObject/);
  assert.match(css, /svg:is\(:has\(image\)/);
  assert.match(css, /disappear/);
  assert.match(css, /:hover/);
  assert.equal(css.includes('[data-id]'), false);
});

test("a sender's photo in a group follows the profile blur, not the chat blur", () => {
  const css = waPrivacyCss();
  const start = css.indexOf('html[data-ambaser-blur-profile]');
  assert.match(css.slice(0, start), /:not\(:is\(\[src\*="pps\.whatsapp\.net"\]/);
  assert.match(css.slice(start), /#main img:is\(\[src\*="pps\.whatsapp\.net"\]/);
});

// Commas inside :is() and :not() belong to one selector. Only the commas between rules count.
function topLevelParts(selector) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const ch of selector) {
    if (ch === '(') depth++;
    else if (ch === ')' && depth > 0) depth--;
    if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

test('the sign-in QR code is not a target: no rule blurs every image', () => {
  const css = waPrivacyCss();
  for (const block of css.split('}')) {
    const selector = block.split('{')[0] ?? '';
    for (const one of topLevelParts(selector)) {
      assert.notEqual(one, 'img');
      assert.notEqual(one, 'canvas');
      assert.notEqual(one, 'video');
      // :has(canvas) and :not(:has(canvas)) do not match the canvas itself. The sign-in QR is a canvas,
      // so a rule that does match canvas has to stay on the chat list, a header, or one message.
      const asTarget = one.replace(/:not\(:has\(canvas\)\)/g, '').replace(/:has\(canvas\)/g, '');
      if (asTarget.includes('canvas')) assert.match(one, /#pane-side|header|\[data-id\]/);
    }
  }
});

test('a mention written right against a word blurs with the rest of the message', () => {
  const css = waPrivacyCss().split('html[data-ambaser-blur-profile]')[0];
  // The message is blurred from its text box, so bare text next to a mention has nothing to slip out of.
  assert.match(css, /#main \[data-id\][^{]*:is\([^{]*\[data-pre-plain-text\], \.copyable-text\):not\(:is\(/);
  assert.match(css, /\[data-ambaser-open\] :is\([^{]*\[data-pre-plain-text\], \.copyable-text\)/);
});

test('"Show names" uncovers only the marked names, and only while chats are blurred', () => {
  const css = waPrivacyCss();
  const rules = css.split('}').filter((block) => block.includes(`[${WA_NAME_ATTR}]`));
  assert.ok(rules.length > 0);
  for (const block of rules) {
    const selector = block.split('{')[0];
    for (const one of topLevelParts(selector)) assert.ok(one.startsWith(`html[data-ambaser-blur-chat][${WA_NAMES_ATTR}] `), one);
    assert.doesNotMatch(block.split('{')[1], /blur\(/); // it only takes the blur away
  }
  // Ids that match nothing outrank the #pane-side and #main blur rules.
  assert.match(css, /:not\(#ambaser-x\):not\(#ambaser-y\)/);
});
