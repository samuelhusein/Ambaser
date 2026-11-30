const root = document.documentElement;

// Ambaser is for computers: on a phone or tablet, say so at the start and instead of downloading.
// An iPad can call itself a Mac, but a Mac has no touch screen.
const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const notice = document.getElementById('desktop-only');
if (mobile) {
  notice.showModal();
  for (const link of document.querySelectorAll('#download, [data-download]')) {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      notice.showModal();
    });
  }
  document.querySelector('.island-hint').textContent = 'Ketuk aku';
}
const copy = document.getElementById('copy-link');
copy.addEventListener('click', () => {
  navigator.clipboard
    .writeText(location.origin + location.pathname)
    .then(() => (copy.textContent = 'Tautan tersalin'))
    .catch(() => (copy.textContent = 'Gagal menyalin. Salin dari address bar'));
});
for (const button of document.querySelectorAll('.themes button')) {
  button.addEventListener('click', () => {
    root.dataset.theme = button.dataset.theme;
    for (const other of document.querySelectorAll('.themes button')) other.setAttribute('aria-pressed', String(other === button));
  });
}

// Made-up songs, so that no real cover or lyrics are shown. The island and the window play the same one.
const songs = [['Senja di Ambarawa', '#ff8a5b'], ['Kereta Terakhir', '#36d1c4'], ['Hujan di Ngawi', '#d58bff']];
let song = 0;
let playing = true;
const island = document.getElementById('island');
const skip = (step) => {
  song = (song + step + songs.length) % songs.length;
  for (const title of document.querySelectorAll('.song')) title.textContent = songs[song][0];
  root.style.setProperty('--cover', songs[song][1]);
};
for (const button of document.querySelectorAll('.js-next')) button.addEventListener('click', () => skip(1));
for (const button of document.querySelectorAll('.js-prev')) button.addEventListener('click', () => skip(-1));
const plays = document.querySelectorAll('.js-play');
for (const play of plays) {
  play.addEventListener('click', () => {
    playing = !playing;
    document.body.classList.toggle('paused', !playing);
    for (const other of plays) {
      other.querySelector('path').setAttribute('d', playing ? 'M8 5v14M16 5v14' : 'M8 5l11 7-11 7z');
      other.setAttribute('aria-label', playing ? 'Jeda animasi' : 'Putar animasi');
    }
  });
}
const lyricsToggle = document.getElementById('lyrics-toggle');
lyricsToggle.addEventListener('click', () => {
  const closed = document.querySelector('.fold').classList.toggle('closed');
  lyricsToggle.setAttribute('aria-pressed', String(!closed));
});

// A tap opens it on a touch screen.
island.addEventListener('click', () => island.classList.add('open'));
document.addEventListener('click', (event) => {
  if (!island.contains(event.target)) island.classList.remove('open');
});

const lines = document.querySelectorAll('.lyrics li');
let line = 0;
const sing = () => {
  lines.forEach((li, i) => li.classList.toggle('now', i === line));
  line = (line + 1) % lines.length;
};
sing();
setInterval(() => playing && sing(), 1800);

fetch(`https://raw.githubusercontent.com/samuelhusein/Ambaser/main/package.json?t=${Date.now()}`, { cache: 'no-store' })
  .then((response) => response.json())
  .then(({ version }) => {
    document.getElementById('version').textContent = `v${version}`;
    // The tag is made for every version, so the ZIP is exactly the version shown.
    for (const button of document.querySelectorAll('#download, [data-download]')) {
      button.textContent = `Download ZIP v${version}`;
      button.href = `https://github.com/samuelhusein/Ambaser/archive/refs/tags/v${version}.zip`;
    }
  })
  .catch(() => {});
