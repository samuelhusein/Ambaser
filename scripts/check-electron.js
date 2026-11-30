// Runs before "npm start". Windows cannot replace Electron while Ambaser runs, so an update that brings
// another Electron leaves installing it to the next start.
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

const wanted = read('package-lock.json').packages['node_modules/electron'].version;
let installed = null;
try {
  installed = read('node_modules/electron/package.json').version;
} catch {} // not installed

if (installed !== wanted) {
  console.log(`Installing Electron ${wanted} (now: ${installed ?? 'none'})...`);
  const { status } = spawnSync('npm install --no-audit --no-fund', { cwd: root, stdio: 'inherit', shell: true });
  // Offline, or another copy is open: the Electron already there still works.
  if (status !== 0) console.warn('Electron was not updated. Close every Ambaser window, in all profiles, check the connection and run npm start again.');
}
