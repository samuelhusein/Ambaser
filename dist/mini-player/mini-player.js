// Shows what main/mini-player.ts sends every second and sends back what the user presses.
const get = (id) => document.getElementById(id);
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const art = get('art');
const play = get('play');
const seek = get('seek');
const volume = get('volume');

let dragging = null; // the slider being dragged: an update must not pull its thumb from under the pointer
for (const slider of [seek, volume]) {
  slider.addEventListener('pointerdown', () => (dragging = slider));
  slider.addEventListener('change', () => (dragging = null));
}
seek.addEventListener('change', () => miniPlayer.command('seekto', Number(seek.value)));
// The computer's volume where it is known (macOS, Windows), otherwise the player's own.
let sound = null;
let muted = false;
let loud = 1; // the player's volume before it was muted
function showVolume(level, off) {
  muted = off || level === 0;
  if (dragging !== volume) volume.value = String(muted ? 0 : level);
  get('waves').setAttribute('d', muted ? 'M16.5 9.5l5 5M21.5 9.5l-5 5' : 'M16.5 9a4.5 4.5 0 0 1 0 6');
  const button = get('mute');
  button.ariaPressed = String(muted);
  button.title = button.ariaLabel = muted ? 'Unmute' : 'Mute';
}
function setVolume(level) {
  if (sound) miniPlayer.setVolume(level);
  else miniPlayer.command('volume', level);
}
volume.addEventListener('input', () => {
  setVolume(Number(volume.value)); // heard while dragging
  showVolume(Number(volume.value), false);
});
get('mute').addEventListener('click', () => {
  if (sound) {
    // At zero without being muted there is nothing to unmute, so it is turned up.
    if (muted && sound.volume === 0) setVolume((sound.volume = 0.5));
    else miniPlayer.setMuted((sound.muted = !muted));
    return showVolume(sound.volume, sound.muted);
  }
  if (!muted) loud = Number(volume.value);
  const level = muted ? loud || 1 : 0;
  setVolume(level);
  showVolume(level, false);
});
play.addEventListener('click', () => miniPlayer.command('playpause'));
get('previous').addEventListener('click', () => miniPlayer.command('previoustrack'));
get('next').addEventListener('click', () => miniPlayer.command('nexttrack'));
get('song').addEventListener('click', () => miniPlayer.showTab());
// Closing it also pauses the song. The island slides back up before it goes.
// Not named close: that would replace window.close, which it ends with.
let closing = false;
function dismiss() {
  if (closing) return; // a second press must not start the song again
  closing = true;
  if (song?.playing) miniPlayer.command('playpause');
  const classes = document.documentElement.classList;
  if (!classes.contains('island') || matchMedia('(prefers-reduced-motion: reduce)').matches) return window.close();
  classes.remove('ready', 'expanded');
  classes.add('leaving');
  setTimeout(() => window.close(), 260); // the length of the way out in mini-player.css
}
get('close').addEventListener('click', dismiss);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') dismiss();
});
// Space plays and pauses, whichever control was used last: a focused button must not take it (Enter still
// presses it).
document.addEventListener('keydown', (event) => {
  if (event.code !== 'Space') return;
  event.preventDefault();
  if (!event.repeat && !play.disabled) miniPlayer.command('playpause');
});
document.addEventListener('keyup', (event) => {
  if (event.code === 'Space') event.preventDefault(); // a button is pressed when Space comes up
});
art.addEventListener('error', () => (art.hidden = true));

// Lyrics start closed, but with the setting on are looked up with each song, so that they open at once.
const lyrics = get('lyrics');
const lyricsButton = get('lyrics-btn');
lyricsButton.hidden = !new URLSearchParams(location.search).has('lyrics'); // not in incognito
document.documentElement.classList.toggle('incognito', lyricsButton.hidden);
let song = null; // what onUpdate last got
let updatedAt = 0;
let shownFor = null; // the song the lyrics are for, or 'off'
let retryAt = Infinity; // when to ask again after a failure
let state = 'none'; // or 'loading', 'found', or 'off' in Settings
const HOW_TO_TURN_ON = `Lyrics are off. To turn them on:
1. In Ambaser, open the ⋮ menu and choose Settings.
2. Choose Privacy.
3. Under Song lyrics, choose On.

When on, the title and first artist of each song are sent to lrclib.net while the mini player is open.`;
let wanted = false; // the user opened them: they close for a song without lyrics and come back with the next
let request = 0; // answers for an earlier song are dropped
let timed = []; // [time, element]
let now = null;
let unfolded = false; // the lyrics are open, or opening
let folding; // takes their room away once they have closed
const FOLD_MS = 440; // a little more than the transition in mini-player.css

const page = document.documentElement.classList;
miniPlayer.onSide((above) => page.toggle('below', !above));

// The room is there before they open, and until they have closed.
async function unfold(open) {
  unfolded = open;
  clearTimeout(folding);
  if (!open) {
    bendFor(false);
    page.remove('open');
    folding = setTimeout(() => {
      lyrics.hidden = true;
      void miniPlayer.lyricsRoom(false);
    }, FOLD_MS);
    return;
  }
  await miniPlayer.lyricsRoom(!page.contains('medium')); // there they take the player's place instead
  if (!unfolded) return; // closed again meanwhile
  lyrics.hidden = false;
  now?.classList.remove('now');
  now = null;
  followLyrics(true);
  bendFor(true);
  page.add('open');
}

function showLines(lines, message) {
  timed = [];
  now = null;
  const paragraph = (text, className = '') => {
    const p = document.createElement('p');
    p.textContent = text;
    p.className = className;
    return p;
  };
  const rows = lines.map((line) => {
    const row = paragraph(line.text, line.time === null ? '' : 'timed');
    if (line.time !== null) timed.push([line.time, row]);
    if (line.time !== null) row.dataset.time = String(line.time);
    return row;
  });
  lyrics.classList.toggle('synced', timed.length > 0); // starts in the middle, with the lines around it misted
  lyrics.replaceChildren(...(rows.length ? [...rows, paragraph('Lyrics from LRCLIB', 'source')] : [paragraph(message)]));
  lyrics.scrollTop = 0;
  showOffset(timed.length ? readOffset() : 0);
  followLyrics();
}

// How far the lyrics' timing is moved, for a song whose lyrics run early or late: + shows each line sooner.
// Kept for each song, in this computer only.
const OFFSETS = 'lyricsOffsets';
const OFFSETS_KEPT = 200;
const OFFSET_STEP = 0.5;
let offset = 0;
const offsetBox = get('offset');
function readOffset() {
  try {
    return Number(JSON.parse(localStorage.getItem(OFFSETS) ?? '{}')[shownFor]) || 0;
  } catch {
    return 0;
  }
}
function showOffset(seconds) {
  offset = Math.round(seconds * 10) / 10;
  offsetBox.hidden = timed.length === 0;
  get('offset-value').textContent = offset === 0 ? 'In time' : `${offset > 0 ? '+' : '−'}${Math.abs(offset).toFixed(1)} s`;
}
function moveOffset(by) {
  showOffset(offset + by);
  try {
    const all = JSON.parse(localStorage.getItem(OFFSETS) ?? '{}');
    delete all[shownFor]; // to the end, as the newest
    if (offset) all[shownFor] = offset;
    const keys = Object.keys(all);
    for (const old of keys.slice(0, Math.max(0, keys.length - OFFSETS_KEPT))) delete all[old];
    localStorage.setItem(OFFSETS, JSON.stringify(all));
  } catch {} // not kept, but used until the song changes
  followLyrics(false, true);
}
get('sooner').addEventListener('click', () => moveOffset(OFFSET_STEP));
get('later').addEventListener('click', () => moveOffset(-OFFSET_STEP));

// A line sung at a time, clicked, plays from there. Not one being selected, or misted out of sight.
let seekedTo = null;
let seekedAt = 0;
lyrics.addEventListener('click', (event) => {
  const line = event.target.closest('.timed');
  if (!line || !song?.duration || getSelection()?.toString() || Number(getComputedStyle(line).opacity) < 0.2) return;
  const to = Math.min(Math.max(Number(line.dataset.time) - offset, 0), song.duration);
  miniPlayer.command('seekto', to);
  // Shown at once; the page's own answer comes with the next update.
  seekedTo = to;
  seekedAt = performance.now();
  song = { ...song, time: to };
  updatedAt = seekedAt;
  lyrics.classList.remove('browsing');
  followLyrics(false, true);
});

// Opens or closes the lyrics for what the user wants and what there is to show.
function showState(next, hint) {
  state = next;
  // While looking, they stay as they are: two songs in a row without lyrics must not flash the panel.
  const open = wanted && (state === 'found' || state === 'off' || (state === 'loading' && unfolded));
  if (open !== unfolded) void unfold(open);
  lyricsButton.ariaPressed = String(open);
  lyricsButton.disabled = state !== 'found' && state !== 'off' && !open; // open ones can always be closed
  lyricsButton.title = hint;
  followLyrics();
}

async function updateLyrics(on) {
  if (!on && shownFor !== 'off') {
    shownFor = 'off';
    request++; // drops an answer still on its way
    wanted = false;
    showLines([], HOW_TO_TURN_ON);
    showState('off', 'Lyrics are off. Click to see how to turn them on');
  }
  if (!on) return;
  // Without a player for a moment, as between two songs, the last lyrics stay.
  if (lyricsButton.hidden || !song) return;
  // With the length, which a page can report a moment after the new title; the version is chosen by it.
  const key = JSON.stringify([song.title, song.artist, Math.round(song.duration)]);
  const retry = key === shownFor;
  if (retry && performance.now() < retryAt) return;
  shownFor = key;
  retryAt = Infinity;
  const mine = ++request;
  // A retry changes nothing on screen until it succeeds.
  if (!retry) {
    showLines([], 'Looking for lyrics…');
    showState('loading', 'Looking for lyrics…');
  }
  const lines = await miniPlayer.lyrics().catch(() => null);
  if (mine !== request) return;
  if (!lines) retryAt = performance.now() + 30000;
  if (lines?.length) {
    showLines(lines);
    showState('found', 'Lyrics from lrclib.net, which gets the title and artist of each song');
  } else showState('none', lines ? 'No lyrics found' : 'Lyrics could not be loaded');
}

// The browser's smooth scrolling is short and abrupt, so the list is moved here, easing in and out.
let gliding = 0;
function scrollLyrics(top, at_once) {
  cancelAnimationFrame(gliding);
  const from = lyrics.scrollTop;
  const to = Math.max(0, Math.min(top, lyrics.scrollHeight - lyrics.clientHeight));
  if (at_once) return void (lyrics.scrollTop = to);
  const began = performance.now();
  const step = (time) => {
    const done = Math.min(Math.max((time - began) / 700, 0), 1);
    const eased = done < 0.5 ? 4 * done ** 3 : 1 - (2 - 2 * done) ** 3 / 2;
    lyrics.scrollTop = from + (to - from) * eased;
    if (done < 1) gliding = requestAnimationFrame(step);
  };
  gliding = requestAnimationFrame(step);
}
for (const type of ['wheel', 'pointerdown']) lyrics.addEventListener(type, () => cancelAnimationFrame(gliding), { passive: true }); // the user's scrolling wins

// The lines that show: the one being sung and its neighbours, or the first two before it starts.
function showAround(index) {
  timed.forEach(([, element], i) => element.classList.toggle('near', index < 0 ? i < 2 : Math.abs(i - index) < 2));
}
let browsing; // takes the other lines away again after scrolling by hand
lyrics.addEventListener('wheel', () => {
  lyrics.classList.add('browsing');
  clearTimeout(browsing);
  browsing = setTimeout(() => {
    lyrics.classList.remove('browsing');
    now = null; // scrolls back to the line being sung
    followLyrics();
  }, 3000);
}, { passive: true });

// Marks the line being sung and keeps it in the middle: at once with `jump`, otherwise by scrolling there.
// `moved`: the time was changed on purpose (a line clicked, the timing moved), so it may go back a line too.
function followLyrics(jump = false, moved = false) {
  if (lyrics.hidden || !song || timed.length === 0) return;
  const time = song.time + offset + (song.playing ? (performance.now() - updatedAt) / 1000 : 0);
  const index = timed.findLastIndex(([start]) => start <= time);
  const line = timed[index]?.[1] ?? null;
  if (line === now) return void showAround(index);
  // The time is estimated between updates. One that is a little behind must not step back a line and forth again.
  const current = timed.findIndex(([, element]) => element === now);
  if (!jump && !moved && current > 0 && index === current - 1 && timed[current][0] - time < 1.5) return;
  showAround(index);
  now?.classList.remove('now');
  line?.classList.add('now');
  now = line;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Before the first line is sung, as after seeking back, that line waits in the middle: the top of the list.
  const top = line ? line.offsetTop - (lyrics.clientHeight - line.offsetHeight) / 2 : 0;
  scrollLyrics(top, calm || jump);
}
setInterval(() => followLyrics(), 100); // close to when the line starts

lyricsButton.addEventListener('click', () => {
  wanted = !unfolded;
  showState(state, lyricsButton.title);
});

// The window style: dragged by any part that is not a control, unless locked there.
const query = new URLSearchParams(location.search);
const glass = document.querySelector('.glass');
let held = false; // dragged or resized: only then is there a release to tell of
function release() {
  if (!held) return;
  held = false;
  miniPlayer.drag(false); // ends a resize too
}
const lockButton = get('lock');
function showLock(locked) {
  page.toggle('locked', locked);
  lockButton.ariaPressed = String(locked);
  lockButton.title = locked ? 'Position is locked (click to unlock)' : 'Lock position';
  get('shackle').setAttribute('d', locked ? 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3' : 'M8.5 11V8a3.5 3.5 0 0 1 6.8-1.2'); // open or shut
}
lockButton.hidden = query.has('island'); // the island is always in its place
showLock(query.has('locked'));
lockButton.addEventListener('click', async () => showLock(await miniPlayer.lock()));
glass.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || query.has('island') || event.target.closest('button, input, .grip, #lyrics, #offset')) return;
  glass.setPointerCapture(event.pointerId); // the release arrives even outside the window
  held = true;
  miniPlayer.drag(true);
});
glass.addEventListener('lostpointercapture', release);
// Resized by its side edges, in steps; mini-player.css lays out each size.
for (const grip of document.querySelectorAll('.grip')) {
  grip.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    grip.setPointerCapture(event.pointerId);
    held = true;
    miniPlayer.resize(Number(grip.dataset.edge));
  });
  grip.addEventListener('lostpointercapture', release);
}
// The release ends a drag or a resize. Losing the capture alone is not relied on: it may never come, for
// example when what held it has just been laid out elsewhere.
for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, release, true);
document.addEventListener('pointermove', (event) => {
  if (event.buttons === 0) release();
});

// A change of size, in step with main/mini-player.ts.
let morph = [];
miniPlayer.onMorph((after, origin, [x, y]) => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const running of morph) running.cancel();
  glass.style.transformOrigin = origin;
  const small = { transform: `scale(${x}, ${y})` };
  const contents = [...glass.children];
  // One keyframe: the other end is whatever the element looks like by itself.
  morph = after
    ? [
        glass.animate([small, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }),
        ...contents.map((e) => e.animate([{ opacity: 0, offset: 0 }], { duration: 300, delay: 60, fill: 'backwards', easing: 'ease-out' })),
      ]
    : [
        glass.animate([{ transform: 'none' }, small], { duration: 170, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' }),
        ...contents.map((e) => e.animate([{ opacity: 0, offset: 1 }], { duration: 130, fill: 'forwards' })),
      ];
});
miniPlayer.onHover((over) => page.toggle('hover', over));
get('max').addEventListener('click', () => miniPlayer.showTab()); // brings Ambaser up at this song's tab
get('back').addEventListener('click', () => {
  wanted = false;
  showState(state, lyricsButton.title);
});
miniPlayer.onSize((size) => {
  // Open lyrics need room of their own only where they do not take the player's place.
  if (unfolded && size !== 2 && page.contains('medium') !== (size === 1)) void miniPlayer.lyricsRoom(size !== 1);
  page.toggle('medium', size === 1);
  page.toggle('tiny', size === 2);
  if (size === 2 && wanted) lyricsButton.click(); // too narrow to read them in
});

// The island: a bar at the top of the screen that opens into the player under the pointer.
const barArt = get('bar-art');
barArt.addEventListener('error', () => (barArt.hidden = true));
if (query.has('island')) {
  page.add('island', 'below');
  page.toggle('notch', !!query.get('notch'));
  document.documentElement.style.setProperty('--bar', `${query.get('island')}px`);
  // Two frames, so that the place it starts from has been drawn.
  miniPlayer.onEnter(() => requestAnimationFrame(() => requestAnimationFrame(() => page.add('ready'))));
  miniPlayer.onExpand((expanded) => page.toggle('expanded', expanded));
}

// Both styles have the cover itself behind them, blurred, as a glow. The colour that follows the cover is read
// by the main process (a picture's server may refuse the page's read of its pixels); without one the theme's stays.
const glow = get('glow');
glow.addEventListener('error', () => (glow.hidden = true));
function tint(artwork) {
  glow.hidden = !artwork;
  if (artwork) glow.src = artwork;
  else glow.removeAttribute('src');
}

// The desktop behind the window, blurred: the glass takes its place. Without it (not asked for, or not allowed to
// look) the page keeps the clear glass it has. It is a picture a little larger than the window, or on Windows the
// whole screen, streamed; where the window's corner is in it is in the variables below.
const picture = document.querySelector('#backdrop img.back');
// Two, used in turn: a new stream (another screen, another speed) shows once it has a picture, and the old one until then.
const videos = [...document.querySelectorAll('#backdrop video.back')];
let live = videos[0]; // the one showing
let streaming = ''; // the screen and speed of the stream shown, or on its way
let broken = ''; // a screen that could not be streamed: the glass stays clear rather than asking again on every move
let waiting = null; // where the window is on the new stream's screen, until that stream shows
function stopVideo(video) {
  video.srcObject?.getTracks().forEach((track) => track.stop());
  video.srcObject = null;
}
function placeBackdrop(backdrop) {
  const style = document.documentElement.style;
  style.setProperty('--bw', `${backdrop.width}px`);
  style.setProperty('--bh', `${backdrop.height}px`);
  style.setProperty('--pl', `${backdrop.left}px`);
  style.setProperty('--pr', `${backdrop.right}px`);
  style.setProperty('--pt', `${backdrop.top}px`);
  style.setProperty('--pb', `${backdrop.bottom}px`);
}
async function stream(backdrop) {
  const key = `${backdrop.source} ${backdrop.fps}`;
  if (key === streaming) {
    if (waiting) waiting = backdrop;
    else placeBackdrop(backdrop);
    return;
  }
  streaming = key;
  waiting = backdrop;
  // Half the screen's size is plenty, as it is blurred.
  const video = { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: backdrop.source, maxWidth: Math.round(backdrop.width / 2), maxHeight: Math.round(backdrop.height / 2), maxFrameRate: backdrop.fps ?? 15 } };
  const media = await navigator.mediaDevices.getUserMedia({ audio: false, video }).catch((err) => {
    console.error(`glass: ${err.message}`);
    return null;
  });
  if (streaming !== key) return media?.getTracks().forEach((track) => track.stop()); // another one was asked for meanwhile
  if (!media) {
    broken = backdrop.source;
    waiting = null;
    stopVideo(live);
    return page.remove('glassy');
  }
  const next = videos.find((each) => each !== live);
  stopVideo(next);
  next.addEventListener('loadeddata', () => {
    if (streaming !== key) return;
    placeBackdrop(waiting);
    waiting = null;
    next.hidden = false;
    picture.hidden = true;
    live.hidden = true;
    stopVideo(live);
    live = next;
    if (page.contains('glassy')) return;
    page.add('glassy');
    void drawBend();
  }, { once: true });
  next.srcObject = media;
  void next.play().catch(() => {});
}
miniPlayer.onBackdrop((backdrop) => {
  if (!backdrop || backdrop.source === broken) return page.remove('glassy');
  if (backdrop.source) return void stream(backdrop);
  placeBackdrop(backdrop);
  for (const each of videos) each.hidden = true;
  picture.hidden = false;
  picture.src = backdrop.url;
  if (page.contains('glassy')) return;
  page.add('glassy');
  void drawBend();
});

// The glass bends the desktop along its rim. The filter moves each point of the picture by what a map says; the
// map has, in red and green, which way and how far, strongest at the rim and nothing from RIM in or outside the
// glass. It is drawn for the glass's size, corners and place in the window, so again when those change (the glass
// grows and shrinks as the player does, and as the lyrics open). There are two filters, used in turn: the new map
// goes into the one not shown and is shown once it has loaded. A filter whose map is still loading moves the whole
// picture by half the scale, which showed as a blink.
const glassBox = document.querySelector('.glass');
const panel = get('lyrics-panel');
const filters = document.querySelectorAll('.defs filter');
const RIM = 26;
const EDGE = 24; // the filtered box reaches this far past the window; also in mini-player.css
let bendKey = '';
let shownMap = '';
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
// `tall`: the height the glass is about to have, for a map that is ready before it gets there.
async function drawBend(tall) {
  const w = Math.round(glassBox.offsetWidth);
  const h = Math.round(tall ?? glassBox.offsetHeight);
  if (!w || !h || !page.contains('glassy')) return;
  const radius = Math.min(parseFloat(getComputedStyle(glassBox).borderBottomLeftRadius) || 0, w / 2, h / 2);
  const width = innerWidth + 2 * EDGE;
  const height = innerHeight + 2 * EDGE;
  // The glass is as wide as the window, or (the island) in the middle of it, and sits at its bottom, or its top.
  const left = (width - w) / 2;
  const top = page.contains('below') ? EDGE : height - EDGE - h;
  const key = `${width} ${height} ${w} ${h} ${radius} ${top}`;
  if (key === bendKey) return;
  bendKey = key;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const map = context.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Distance to a rounded rectangle, and the way out from it.
      const px = x - left - w / 2;
      const py = y - top - h / 2;
      const qx = Math.abs(px) - (w / 2 - radius);
      const qy = Math.abs(py) - (h / 2 - radius);
      const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
      const depth = -out;
      let nx = 0;
      let ny = 0;
      if (qx > 0 && qy > 0) {
        const length = Math.hypot(qx, qy);
        nx = (qx / length) * Math.sign(px);
        ny = (qy / length) * Math.sign(py);
      } else if (qx > qy) nx = Math.sign(px);
      else ny = Math.sign(py);
      // Nothing outside: a glass shrinking to this size shows the picture there unbent until it has gone.
      const strength = depth < 0 || depth >= RIM ? 0 : (1 - depth / RIM) ** 2;
      const at = (y * width + x) * 4;
      map.data[at] = 128 + nx * strength * 127;
      map.data[at + 1] = 128 + ny * strength * 127;
      map.data[at + 2] = 128;
      map.data[at + 3] = 255;
    }
  }
  context.putImageData(map, 0, 0);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve));
  const url = blob && URL.createObjectURL(blob);
  if (url) await Object.assign(new Image(), { src: url }).decode().catch(() => {});
  if (!url || key !== bendKey) return url && URL.revokeObjectURL(url); // a newer one is on its way
  const flip = !page.contains('flip');
  const filter = filters[flip ? 1 : 0];
  const image = filter.querySelector('feImage');
  for (const node of [filter, image]) {
    node.setAttribute('width', String(width));
    node.setAttribute('height', String(height));
  }
  image.setAttribute('href', url);
  await frame();
  await frame();
  if (key !== bendKey) return URL.revokeObjectURL(url);
  page.toggle('flip', flip);
  page.add('bent');
  if (shownMap) URL.revokeObjectURL(shownMap);
  shownMap = url;
}
// Once the size has settled: the lyrics opening, for one, make their own map ahead (see unfold).
let bendTimer;
const redrawBend = () => {
  clearTimeout(bendTimer);
  bendTimer = setTimeout(drawBend, 100);
};
new ResizeObserver(redrawBend).observe(glassBox);
addEventListener('resize', redrawBend);
// The height the glass is going to: the player's, and the lyrics' where they are above or below it.
function bendFor(open) {
  if (page.contains('medium')) return; // there the lyrics take the player's place
  void drawBend(glassBox.offsetHeight - panel.offsetHeight + (open ? 130 : 0)); // 130: .open #lyrics-panel
}

// A title or artist too long for its place fades out on the right, and runs round like a signboard under
// the pointer, each on its own. The text is in a span of its own, which is what moves.
const GAP = 32; // between the end and the start coming round again; also in mini-player.css
function measure(name) {
  const text = name.firstElementChild;
  if (!text) return;
  const width = text.offsetWidth; // of the text once: the copy that follows it shows only while running
  const running = name.matches(':hover, #song:focus-visible *');
  if (running) return;
  name.classList.toggle('long', name.clientWidth > 0 && width > name.clientWidth + 1);
  name.style.setProperty('--run', `${-(width + GAP)}px`);
  name.style.setProperty('--time', `${(width + GAP) / 40}s`); // 40px a second
}
function setName(name, value) {
  if (name.dataset.text === value) return; // the same song: it keeps running
  name.dataset.text = value;
  const text = document.createElement('span');
  text.textContent = text.dataset.text = value;
  name.classList.remove('long');
  name.replaceChildren(text);
  measure(name);
}
const sized = new ResizeObserver((entries) => entries.forEach((entry) => measure(entry.target)));
for (const id of ['title', 'artist']) sized.observe(get(id));

// null: the page has no player now, for example between two pages.
miniPlayer.onUpdate((media, theme, lyricsOn, system, accent) => {
  if (accent) document.documentElement.style.setProperty('--accent', accent);
  else document.documentElement.style.removeProperty('--accent');
  sound = system;
  document.documentElement.dataset.theme = theme;
  // Right after a click on a line, an update can still have the time from before the page moved there.
  const since = (performance.now() - seekedAt) / 1000;
  if (media && seekedTo !== null && since < 1.5 && Math.abs(media.time - (seekedTo + since)) > 2) media = { ...media, time: seekedTo + since };
  song = media;
  updatedAt = performance.now();
  void updateLyrics(lyricsOn);
  followLyrics();
  const artwork = media?.artwork ?? '';
  if (art.dataset.src !== artwork) {
    art.dataset.src = artwork;
    art.hidden = !artwork;
    if (artwork) art.src = artwork;
    else art.removeAttribute('src');
    barArt.hidden = !artwork;
    if (artwork) barArt.src = artwork;
    else barArt.removeAttribute('src');
    tint(artwork);
  }
  get('bar-title').textContent = media ? media.title || media.host : 'Nothing is playing';
  setName(get('title'), media ? media.title || media.host : 'Nothing is playing');
  setName(get('artist'), media?.artist ?? '');
  get('play-icon').setAttribute('d', media?.playing ? 'M8 5v14M16 5v14' : 'M8 5l11 7l-11 7z');
  play.title = play.ariaLabel = media?.playing ? 'Pause' : 'Play';
  play.disabled = !media;
  document.body.classList.toggle('playing', !!media?.playing); // turns the record
  get('previous').hidden = !media?.canPrevious;
  get('next').hidden = !media?.canNext;
  seek.disabled = !media?.duration; // a live stream has no end to seek within
  seek.max = String(media?.duration || 1);
  if (dragging !== seek) seek.value = String(media?.time ?? 0);
  seek.title = media?.duration ? `${clock(media.time)} / ${clock(media.duration)}` : '';
  get('volume-box').hidden = !sound && typeof media?.volume !== 'number';
  if (dragging !== volume) showVolume(sound?.volume ?? media?.volume ?? 0, sound?.muted ?? false);
});
