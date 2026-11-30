// Spotify and other DRM sites refuse the development signature (VMP) that castLabs' Electron comes with.
// This puts the production signature from vmp/ in its place. On macOS it must run before sign-electron.js,
// because code signing seals the signature file into the app.
const { createHash } = require('crypto');
const fs = require('fs');
const path = require('path');

// The name of the signature in vmp/ for this Electron, and the file it replaces.
function locate(exe) {
  if (process.platform === 'win32') {
    return { name: createHash('sha256').update(fs.readFileSync(exe)).digest('hex'), target: `${exe}.sig` };
  }
  // Code signing changes the file's SHA-256 but not the part VMP covers, so here the version and the
  // CPU type the binary was built for (which can differ from Node's, under Rosetta) name the signature.
  const framework = path.resolve(exe, '../../Frameworks/Electron Framework.framework/Versions/A');
  const header = Buffer.alloc(8);
  const file = fs.openSync(path.join(framework, 'Electron Framework'), 'r');
  fs.readSync(file, header, 0, 8, 0);
  fs.closeSync(file);
  const cpu = { 0x0100000c: 'arm64', 0x01000007: 'x64' }[header.readUInt32LE(4)];
  const version = fs.readFileSync(path.resolve(exe, '../../../../version'), 'utf8').trim();
  return { name: `${version}-darwin-${cpu}`, target: path.join(framework, 'Resources', 'Electron Framework.sig') };
}

// Linux's Widevine does not use VMP.
if (process.platform === 'win32' || process.platform === 'darwin') {
  try {
    const { name, target } = locate(require('electron')); // the path to the binary; downloads it first if it is missing
    const signature = path.join(__dirname, '..', 'vmp', `${name}.sig`);
    if (fs.existsSync(signature)) fs.copyFileSync(signature, target);
    else console.warn('No production Widevine signature for this Electron: Spotify and other DRM sites may not play');
  } catch (err) {
    // The browser works without it, so never fail the install, the build or an update.
    console.warn(`Could not install the Widevine signature, DRM sites may not play: ${err.message}`);
  }
}
