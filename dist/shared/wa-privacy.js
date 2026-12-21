"use strict";
// Local-only blur for WhatsApp Web. No Electron imports so it can be unit tested.
// Chat blur covers the name, the message text, and pictures or stickers sent in the conversation.
// It does not cover the whole row: a filter there would smear the time and the portrait too.
// Profile blur covers the portrait only. An emoji drawn as an image sits inside the text, so it is left out.
// The sign-in QR code is outside every selector here.
Object.defineProperty(exports, "__esModule", { value: true });
exports.WA_NAMES_ATTR = exports.WA_NAME_ATTR = exports.WA_BUTTON_DEFAULT = exports.WA_BUTTON_SIZE = exports.WA_BUTTON_ID = void 0;
exports.isWhatsApp = isWhatsApp;
exports.placeWaButton = placeWaButton;
exports.waPrivacyCss = waPrivacyCss;
exports.waButtonCss = waButtonCss;
function isWhatsApp(url) {
    try {
        return new URL(url).hostname === 'web.whatsapp.com';
    }
    catch {
        return false;
    }
}
// The floating control on the page. Its id is kept out of the blur.
exports.WA_BUTTON_ID = 'ambaser-wa-privacy';
exports.WA_BUTTON_SIZE = 44;
const WA_BUTTON_MARGIN = 8;
// Above the message box, which sits in the bottom right corner.
exports.WA_BUTTON_DEFAULT = { right: 20, bottom: 96 };
// Keeps the button on screen. A missing or broken place falls back to the default corner.
function placeWaButton(right, bottom, width, height) {
    const maxRight = Math.max(WA_BUTTON_MARGIN, width - exports.WA_BUTTON_SIZE - WA_BUTTON_MARGIN);
    const maxBottom = Math.max(WA_BUTTON_MARGIN, height - exports.WA_BUTTON_SIZE - WA_BUTTON_MARGIN);
    const r = typeof right === 'number' && Number.isFinite(right) ? right : exports.WA_BUTTON_DEFAULT.right;
    const b = typeof bottom === 'number' && Number.isFinite(bottom) ? bottom : exports.WA_BUTTON_DEFAULT.bottom;
    return {
        right: Math.min(maxRight, Math.max(WA_BUTTON_MARGIN, r)),
        bottom: Math.min(maxBottom, Math.max(WA_BUTTON_MARGIN, b)),
    };
}
// One chat card. Hidden rows are the ones WhatsApp has scrolled away. The innermost row is the card
// itself; a row that only wraps other rows is the list, and blurring that would cover every card.
const LIST_ROW = '#pane-side :is([role="row"], [role="listitem"]):not([aria-hidden="true"]):not(:has([role="row"], [role="listitem"]))';
// One message. The innermost data-id is the bubble. The composer lives in the footer and stays readable.
const MESSAGE = '#main [data-id]:not(:has([data-id])):not(footer [data-id])';
const HEADER = ':is(header[data-testid="conversation-header"], #main header, #side header, div:has(> #pane-side) > header)';
// Name and preview. The innermost one is the text itself, so a box around it is not blurred too.
const TEXT_BITS = 'span[dir], span[title], span.selectable-text, [data-testid="cell-frame-title"], [data-testid="cell-frame-secondary"]';
// The box around one message's text. A mention written right against a word leaves bare text beside the
// mention with no span of its own, so the words are blurred from this box, not from the spans inside it.
const MESSAGE_BOX = '[data-pre-plain-text], .copyable-text';
// The page preload marks the chat names (chat card, chat header, a group sender) with this attribute.
exports.WA_NAME_ATTR = 'data-ambaser-name';
// A picture, a letter avatar, a default silhouette, or a photo painted as a background.
// Emoji are images too, but they live inside the message text (or carry an emoji marker), so they are
// not pictures. Canvas is included only where a profile photo can be one: the list and the headers.
// The sign-in QR is a canvas on the login screen, and it must stay sharp.
const AVATAR_MARKS = ':is(img, [role="img"], [data-icon*="default"], [style*="url("])';
const AVATAR_NOT = ':not(span[dir]):not(span[dir] *):not(span[title]):not(span[title] *)' +
    ':not(span.selectable-text):not(span.selectable-text *):not(.selectable-text):not(.selectable-text *)' +
    ':not(.copyable-text):not(.copyable-text *)' +
    ':not([data-testid="cell-frame-title"] *):not([data-testid="cell-frame-secondary"] *)' +
    ':not([data-emoji]):not(.emoji):not([class*="emoji"]):not([src*="emoji"])' +
    ':not(:has(span[title]))';
const AVATAR = `${AVATAR_MARKS}${AVATAR_NOT}`;
const AVATAR_WITH_CANVAS = `:is(img, canvas, [role="img"], [data-icon*="default"], [style*="url("])${AVATAR_NOT}`;
// An unviewed status draws its green ring in an svg, with the photo as an <image> or in a foreignObject.
// A seen status drops that ring and leaves a plain img, which the rules above already cover.
// Disappearing messages pin a timer on the picture and use the same kind of box. Icon svgs in the
// preview have no embedded photo and no timer, so they stay sharp.
const AVATAR_RING = 'svg:is(:has(image), :has(foreignObject)):not(:has(span[title])):not(:has(span[dir]))';
const AVATAR_TIMER = ':is(div, span):is(:has([data-icon*="disappear"]), :has([data-icon*="ephemeral"]), :has([data-icon*="ttl"]), :has([data-icon="clock"]), :has([data-icon*="timer"]))' +
    ':not(:has(span[title])):not(:has(span[dir])):not(:has(span.selectable-text))' +
    ':not(:has(svg image)):not(:has(foreignObject))';
const SHEET = ':is([data-testid="drawer-right"], [data-testid="chat-info-drawer"], [data-testid="contact-info-drawer"], #main ~ div)';
// A picture or sticker inside the open chat. Emoji images live in the text and stay readable.
// The header portrait is a profile photo, and the composer preview stays sharp while it is typed.
const NOT_EMOJI = ':not([data-emoji]):not(.emoji):not([class*="emoji"]):not([src*="emoji"])' +
    ':not(span[dir] *):not(span[title] *):not(span.selectable-text *):not(.selectable-text *)';
// A profile photo is loaded from WhatsApp's picture servers, while sent media arrives as blob: or data:.
// In a group the sender's photo sits inside the message, and it belongs to the profile blur only.
const PHOTO = ':is([src*="pps.whatsapp.net"], [src*=".cdn.whatsapp.net"])';
const CHAT_MEDIA = `#main :is(img, video):not(header *):not(footer *):not(${PHOTO})${NOT_EMOJI}`;
const SENDER_PHOTO = `#main img${PHOTO}:not(header *):not(footer *)`;
// A video that has not been played is often only a thumbnail painted as a background, as data: or blob:.
const CHAT_MEDIA_BOX = `#main :is([style*="blob:"], [style*="data:image"]):not(:has([data-id])):not(header *):not(footer *)${NOT_EMOJI}`;
const CHAT_MEDIA_CANVAS = `${MESSAGE} canvas${NOT_EMOJI}`;
// A message opens while the pointer is on its bubble. data-id is the whole line, as wide as the chat,
// and WhatsApp gives the bubble no stable name, so the page preload finds it and marks it.
const OPEN_BUBBLE = `${MESSAGE} [data-ambaser-open]`;
const MEDIA = ':is(img, video, canvas, [style*="blob:"], [style*="data:image"])';
const IN_CHAT = ':not(header *):not(footer *)';
function innerText(scope) {
    return `${scope} :is(${TEXT_BITS}):not(:has(:is(${TEXT_BITS})))`;
}
// The attribute sits on <html>. Turning a blur on or off is then just adding or removing it,
// so the stylesheet stays put and the page does not need to be reloaded.
function when(attr, selector) {
    return selector
        .split('\n')
        .map((line) => (line.trim() ? `html[${attr}] ${line.trim()}` : line))
        .join('\n');
}
function rule(attr, selector, body) {
    return `${when(attr, selector)} {\n${body}\n}\n`;
}
function painted(attr, selector, filter) {
    return rule(attr, selector, `  filter: ${filter} !important;\n  transition: filter 0.12s ease-out !important;`);
}
function clear(attr, selector) {
    return rule(attr, selector, '  filter: none !important;');
}
// Words blur. An emoji image inside the same line does not: a filter on the line would smear it,
// and a child cannot cancel a filter on its parent. Two shadows cover WhatsApp's light and dark theme.
function veil(attr, selector, radius) {
    const plain = `${selector}:not(:has(img)):not(:has(canvas))`;
    const mixed = `${selector}:is(:has(img), :has(canvas))`;
    const shadow = '0 0 8px #111b21, 0 0 8px #e9edef';
    return [
        painted(attr, plain, `blur(${radius})`),
        rule(attr, `${mixed},\n${mixed} :is(span, div, a, strong, em, del, code)`, `  -webkit-text-fill-color: transparent !important;\n  text-shadow: ${shadow} !important;`),
    ].join('');
}
function unveil(attr, selector) {
    const plain = `${selector}:not(:has(img)):not(:has(canvas))`;
    const mixed = `${selector}:is(:has(img), :has(canvas))`;
    return [
        clear(attr, plain),
        rule(attr, `${mixed},\n${mixed} :is(span, div, a, strong, em, del, code)`, '  -webkit-text-fill-color: currentColor !important;\n  text-shadow: none !important;'),
    ].join('');
}
const CHAT = 'data-ambaser-blur-chat';
const PROFILE = 'data-ambaser-blur-profile';
exports.WA_NAMES_ATTR = 'data-ambaser-show-names';
// Both on <html>: names show only while the chat blur is on and the user kept names visible.
const NAMES = `${CHAT}][${exports.WA_NAMES_ATTR}`;
// The blur rules carry an id (#pane-side, #main); two ids that match nothing put this one above all of them.
const OUTRANK = ':not(#ambaser-x):not(#ambaser-y)';
// A name stays readable, and so does an emoji inside it. Its photo is the profile blur's business.
function namesCss() {
    return unveil(NAMES, `:is([${exports.WA_NAME_ATTR}], [${exports.WA_NAME_ATTR}] :is(${TEXT_BITS}))${OUTRANK}`);
}
function chatCss() {
    const listText = innerText(LIST_ROW);
    // In a message the outermost one is taken: a mention is a text element inside the text, and picking
    // the innermost would blur the mentioned name and leave the sentence around it readable.
    const messageText = `${MESSAGE} :is(${TEXT_BITS}, ${MESSAGE_BOX}):not(:is(${TEXT_BITS}, ${MESSAGE_BOX}) *)`;
    const titleText = innerText(HEADER);
    return [
        veil(CHAT, listText, '6px'),
        unveil(CHAT, innerText(`${LIST_ROW}:is(:hover, :focus-within)`)),
        veil(CHAT, messageText, '8px'),
        unveil(CHAT, `${OPEN_BUBBLE}[data-ambaser-open] :is(${TEXT_BITS}, ${MESSAGE_BOX})`),
        painted(CHAT, `${CHAT_MEDIA},\n${CHAT_MEDIA_BOX},\n${CHAT_MEDIA_CANVAS}`, 'blur(14px)'),
        // Everything in the marked bubble. A sticker has no bubble, so it opens when pointed at itself.
        clear(CHAT, `${OPEN_BUBBLE} ${MEDIA}${IN_CHAT}${NOT_EMOJI}`),
        clear(CHAT, `${MESSAGE} ${MEDIA}:is([data-ambaser-open], :hover, :focus-within)${IN_CHAT}${NOT_EMOJI}`),
        veil(CHAT, titleText, '6px'),
        unveil(CHAT, innerText(`${HEADER}:is(:hover, :focus-within)`)),
    ].join('');
}
function profileCss() {
    const listPhoto = `${LIST_ROW} ${AVATAR_WITH_CANVAS}`;
    const headerPhoto = `${HEADER} ${AVATAR_WITH_CANVAS}`;
    // The first button in the conversation header is the picture, even when it is not an img.
    const headerButton = `${HEADER} > div[role="button"]:first-child:not(:has(span[title]))`;
    const sheetPhoto = `${SHEET} ${AVATAR}`;
    const sheetText = innerText(SHEET);
    const ring = [LIST_ROW, HEADER, SHEET].map((scope) => `${scope} ${AVATAR_RING}`).join(',\n');
    const timer = [LIST_ROW, HEADER, SHEET].map((scope) => `${scope} ${AVATAR_TIMER}`).join(',\n');
    const ringHover = [LIST_ROW, HEADER, SHEET].map((scope) => `${scope}:is(:hover, :focus-within) ${AVATAR_RING}`).join(',\n');
    const timerHover = [LIST_ROW, HEADER, SHEET].map((scope) => `${scope}:is(:hover, :focus-within) ${AVATAR_TIMER}`).join(',\n');
    return [
        painted(PROFILE, `${listPhoto},\n${headerPhoto},\n${headerButton}`, 'blur(14px)'),
        painted(PROFILE, `${ring},\n${timer}`, 'blur(14px)'),
        veil(PROFILE, sheetText, '6px'),
        painted(PROFILE, sheetPhoto, 'blur(14px)'),
        painted(PROFILE, SENDER_PHOTO, 'blur(14px)'),
        clear(PROFILE, `${SENDER_PHOTO}:hover`),
        // Pointing at a chat card shows its photo. The name stays covered until chat blur is hovered.
        clear(PROFILE, `${LIST_ROW}:is(:hover, :focus-within) ${AVATAR_WITH_CANVAS}`),
        clear(PROFILE, `${HEADER}:is(:hover, :focus-within) ${AVATAR_WITH_CANVAS}`),
        clear(PROFILE, `${HEADER}:is(:hover, :focus-within) > div[role="button"]:first-child:not(:has(span[title]))`),
        clear(PROFILE, `${ringHover},\n${timerHover}`),
        clear(PROFILE, `${SHEET}:is(:hover, :focus-within) ${AVATAR}`),
        unveil(PROFILE, innerText(`${SHEET}:is(:hover, :focus-within)`)),
    ].join('');
}
// Both blurs are always in the sheet. They do nothing until the page sets the matching attribute,
// so switching one on or off does not reload WhatsApp or replace the stylesheet.
// The floating button is never blurred: it is the control that turns the blur off.
function waPrivacyCss() {
    return `#${exports.WA_BUTTON_ID} { filter: none !important; }\n${chatCss()}${namesCss()}${profileCss()}`;
}
// Layout for the lock button. Injected by the browser, so WhatsApp's own rules cannot cover or shrink it.
// right and bottom stay off this sheet: the button sets those itself when it is dragged.
function waButtonCss() {
    return `#${exports.WA_BUTTON_ID} {
  position: fixed !important;
  z-index: 2147483647 !important;
  display: block !important;
  width: ${exports.WA_BUTTON_SIZE}px !important;
  height: ${exports.WA_BUTTON_SIZE}px !important;
  overflow: visible !important;
  visibility: visible !important;
  opacity: 1 !important;
  pointer-events: auto !important;
}
#${exports.WA_BUTTON_ID} > button {
  background: #1c1e22 !important;
  color: #f5f5f7 !important;
  border: 2px solid #f5f5f7 !important;
  cursor: pointer !important;
}
html[data-ambaser-blur-chat] #${exports.WA_BUTTON_ID} > button,
html[data-ambaser-blur-profile] #${exports.WA_BUTTON_ID} > button {
  background: #0a66c2 !important;
  border-color: #8eb7ff !important;
}
`;
}
