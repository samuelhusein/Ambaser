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
volume.addEventListener('input', () => miniPlayer.command('volume', Number(volume.value))); // heard while dragging
play.addEventListener('click', () => miniPlayer.command('playpause'));
get('previous').addEventListener('click', () => miniPlayer.command('previoustrack'));
get('next').addEventListener('click', () => miniPlayer.command('nexttrack'));
get('song').addEventListener('click', () => miniPlayer.showTab());
// The island slides back up before it goes.
function close() {
  const classes = document.documentElement.classList;
  if (!classes.contains('island') || matchMedia('(prefers-reduced-motion: reduce)').matches) return window.close();
  classes.remove('ready', 'expanded');
  classes.add('leaving');
  setTimeout(() => window.close(), 260); // the length of the way out in mini-player.css
}
get('close').addEventListener('click', close);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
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
const FOLD_MS = 320; // a little more than the transition in mini-player.css

const page = document.documentElement.classList;
miniPlayer.onSide((above) => page.toggle('below', !above));

// The room is there before they open, and until they have closed.
async function unfold(open) {
  unfolded = open;
  clearTimeout(folding);
  if (!open) {
    page.remove('open');
    folding = setTimeout(() => {
      lyrics.hidden = true;
      void miniPlayer.lyricsRoom(false);
    }, FOLD_MS);
    return;
  }
  await miniPlayer.lyricsRoom(true);
  if (!unfolded) return; // closed again meanwhile
  lyrics.hidden = false;
  now?.classList.remove('now');
  now = null;
  followLyrics(true);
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
    return row;
  });
  lyrics.replaceChildren(...(rows.length ? [...rows, paragraph('Lyrics from LRCLIB', 'source')] : [paragraph(message)]));
  lyrics.scrollTop = 0;
  followLyrics();
}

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

// Marks the line being sung and keeps it in the middle: at once with `jump`, otherwise by scrolling there.
function followLyrics(jump = false) {
  if (lyrics.hidden || !song || timed.length === 0) return;
  const time = song.time + (song.playing ? (performance.now() - updatedAt) / 1000 : 0);
  const line = timed.findLast(([start]) => start <= time)?.[1] ?? null;
  if (line === now) return;
  now?.classList.remove('now');
  line?.classList.add('now');
  now = line;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (line) lyrics.scrollTo({ top: line.offsetTop - (lyrics.clientHeight - line.offsetHeight) / 2, behavior: calm || jump ? 'instant' : 'smooth' });
}
setInterval(() => followLyrics(), 250);

lyricsButton.addEventListener('click', () => {
  wanted = !unfolded;
  showState(state, lyricsButton.title);
});

// The island: a bar at the top of the screen that opens into the player under the pointer.
const query = new URLSearchParams(location.search);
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

// The island takes the cover's colour: the cover itself, blurred, as a glow, and one colour of it for the
// equalizer. Reading the colour needs the picture's server to allow it; without that the theme's stays.
const glow = get('glow');
glow.addEventListener('error', () => (glow.hidden = true));
function tint(artwork) {
  const root = document.documentElement;
  if (!root.classList.contains('island')) return;
  glow.hidden = !artwork;
  if (artwork) glow.src = artwork;
  else glow.removeAttribute('src');
  root.style.removeProperty('--accent'); // back to the theme's;
  if (!artwork) return;
  const picture = new Image();
  picture.crossOrigin = 'anonymous';
  picture.addEventListener('load', () => {
    if (art.dataset.src !== artwork) return; // the next song's by now
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 16;
    const context = canvas.getContext('2d');
    context.drawImage(picture, 0, 0, 16, 16);
    const { data } = context.getImageData(0, 0, 16, 16);
    // The more colourful a pixel, the more it counts, so that a black or white border does not wash it out.
    const sum = [0, 0, 0];
    let total = 0;
    for (let i = 0; i < data.length; i += 4) {
      const rgb = [data[i], data[i + 1], data[i + 2]];
      const weight = (Math.max(...rgb) - Math.min(...rgb)) ** 2 + 1;
      rgb.forEach((value, channel) => (sum[channel] += value * weight));
      total += weight;
    }
    const mean = sum.map((value) => value / total);
    const lift = 235 / Math.max(...mean, 1); // bright enough to see on black
    root.style.setProperty('--accent', `rgb(${mean.map((value) => Math.round(value * lift)).join(' ')})`);
  });
  picture.src = artwork;
}

// null: the page has no player now, for example between two pages.
miniPlayer.onUpdate((media, theme, lyricsOn) => {
  document.documentElement.dataset.theme = theme;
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
  get('title').textContent = media ? media.title || media.host : 'Nothing is playing';
  get('artist').textContent = media?.artist ?? '';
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
  get('volume-box').hidden = typeof media?.volume !== 'number';
  if (dragging !== volume) volume.value = String(media?.volume ?? 0);
});
