const root = document.documentElement;
for (const button of document.querySelectorAll('.themes button')) {
  button.addEventListener('click', () => {
    root.dataset.theme = button.dataset.theme;
    for (const other of document.querySelectorAll('.themes button')) other.setAttribute('aria-pressed', String(other === button));
  });
}

// Made-up songs, so that no real cover or lyrics are shown.
const songs = [['Senja di Ambarawa', '#ff8a5b'], ['Kereta Terakhir', '#36d1c4'], ['Hujan di Ngawi', '#d58bff']];
let song = 0;
let playing = true;
const island = document.getElementById('island');
document.getElementById('next').addEventListener('click', () => {
  song = (song + 1) % songs.length;
  island.querySelector('.song').textContent = songs[song][0];
  root.style.setProperty('--cover', songs[song][1]);
});
const play = document.getElementById('play');
play.addEventListener('click', () => {
  playing = !playing;
  document.body.classList.toggle('paused', !playing);
  play.querySelector('path').setAttribute('d', playing ? 'M8 5v14M16 5v14' : 'M8 5l11 7-11 7z');
  play.setAttribute('aria-label', playing ? 'Jeda animasi' : 'Putar animasi');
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
