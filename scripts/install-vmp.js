// Spotify and other DRM sites refuse the development signature (VMP) that castLabs' Electron comes with.
// vmp/ holds production signatures, each named after the SHA-256 of the exact electron.exe it belongs to.
// shortcut: Windows only; macOS needs its own signatures, installed before sign-electron.js runs.
const { createHash } = require('crypto');
const fs = require('fs');
const path = require('path');

if (process.platform === 'win32') {
  try {
    const exe = require('electron'); // the path to the binary; downloads it first if it is missing
    const hash = createHash('sha256').update(fs.readFileSync(exe)).digest('hex');
    const signature = path.join(__dirname, '..', 'vmp', `${hash}.sig`);
    if (fs.existsSync(signature)) fs.copyFileSync(signature, `${exe}.sig`);
    else console.warn('No production Widevine signature for this Electron: Spotify and other DRM sites may not play');
  } catch (err) {
    // The browser works without it, so never fail the install, the build or an update.
    console.warn(`Could not install the Widevine signature, DRM sites may not play: ${err.message}`);
  }
}
