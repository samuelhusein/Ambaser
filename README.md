# Ambaser

Ambaser adalah browser dari Ngawi Timur, di-develop oleh Mas Amba di Ambarawa.

A small desktop web browser built on Electron and TypeScript. It has its own tab strip, favorites bar, history, download list and proxy/DNS settings, and keeps memory use low by putting idle tabs to sleep.

## Features

- **Ad blocker**: blocks ads, trackers and pop-up ad networks with Ghostery's engine; the shield button turns it off. Filter lists are downloaded from GitHub and jsDelivr and refreshed every few days.
- **Tabs**: groups with colors and icons, drag to reorder, hover previews, a speaker icon on tabs that are playing sound, mute per tab, and a `+N` button that lists the tabs that do not fit. Right-click a tab to duplicate or pin it: a pinned tab is just its icon at the left end, is kept for the next start, and is left alone by "Close other tabs", "Close tabs to the right" and "Close all tabs".
- **Media control center**: the music-note button in the toolbar (highlighted while a tab plays sound) lists each playing tab with its artwork, title and artist, and has play/pause, previous/next track, 10-second skips, a position slider and picture-in-picture. Players without a picture, such as Spotify, get a mini player instead: a small window that stays on top, glossy and see-through in the browser's theme colours with a faint, blurred zoom of the cover behind, with the cover as a record that turns while the song plays, play/pause, previous/next, the position, and the volume with a mute button (the computer's volume on macOS and Windows, that player's elsewhere). Its lyrics button shows lyrics from [LRCLIB](https://lrclib.net), following the song when they are timed. They are off until turned on in Settings > Privacy, and nothing is sent before that; until then the button shows how to turn them on. When on, they are closed at first but looked up right away: while the mini player is open, the title and first artist of each song are sent to lrclib.net. The button is off for songs without lyrics. Incognito windows have no lyrics. For Spotify it also opens by itself when music is playing and the browser is minimized (the island also when the browser is covered), and closes when you come back. WhatsApp's voice notes and message sounds never open it by themselves. Clicking the song goes to its tab. A title or artist too long to fit fades out and runs round while the pointer is on it, each on its own. Drag it by any empty part; it goes to the corner of the screen on the side it was dragged to, and the next one opens where it was left. Pull its left or right edge to make it smaller, in two steps: first upright with the square cover on top instead of the record, where the lyrics take the player's place until Back is pressed and the volume is just its mute button, and then just the cover, where the buttons to open Ambaser and to close show faintly, the other controls under the pointer. Closing the mini player with its button also pauses the song. While it has the keyboard, Space plays and pauses. Its padlock button locks its place and size. On macOS the panel can also show the mini player as an island instead: a black bar at the top middle of the screen, around the notch where there is one, with the cover faintly behind it and the square cover instead of the record, that opens into the player under the pointer. Players inside iframes are not listed.
- **Tab sleep**: a background tab idle for 10 minutes is emptied to free memory and reloads when selected. Tabs that are playing media (also while nothing is heard), are loading, are in the mini player, or have dev tools open are left alone, as are WhatsApp Web, sites allowed to notify and tabs with unread messages.
- **Favorites bar**: pages pinned with the star appear under the address bar. Manage them in Settings > Favorites.
- **Address bar**: history and Google suggestions (suggestions are off in incognito).
- **History**: search, delete single entries, or clear everything.
- **Downloads**: files save straight to the Downloads folder, numbered instead of overwritten ("file (1).pdf"). The list pops up when one starts, with progress, pause/resume, cancel, and "show in folder". Large files download in 4 parts at once when the server supports it. "Save Image…" still asks where to save. Incognito windows list their own downloads until you quit; the files stay on disk.
- **WhatsApp privacy**: on web.whatsapp.com, two switches blur the conversation and the profile pictures. Both are off until turned on, from the lock button on the page or from Settings > Privacy, and the two stay in step. Blur chats covers names, message text, and the pictures, stickers and videos sent in the chat. Blur profiles covers profile photos, including one with an unviewed status ring and one with the disappearing-messages timer. Pointing at a row, a message, a picture or a photo shows it. Emoji stay sharp, and so does the sign-in QR code. The lock button can be dragged, and where it was left is remembered. Nothing is sent anywhere: the blur is local styling on the page.
- **Settings**: proxy and DNS-over-HTTPS (Network), WhatsApp blur, song lyrics, and clear cache / cookies / history (Privacy).
- **Incognito windows**: separate in-memory session, nothing saved.
- **Menu**: the three-dot button holds incognito, profiles, history, developer tools and settings.
- **Profiles**: Menu > Profiles adds, opens, renames, recolours or deletes a profile with its own logins, history, favorites and settings. With more than one, a coloured avatar at the top right and a line along the window show which one you are in, and Ambaser asks which one to use when it starts. Each one runs as its own copy of the app, so it uses more memory; an extra profile quits when its last window closes, and must be closed before it can be deleted. The first profile cannot be deleted.
- **QR code**: the button at the right end of the address bar shows the current page's address as a QR code, to open it on a phone. It is made locally.
- **Certificate warnings**: a bad certificate shows a warning page. "Proceed" is remembered for that host in the normal profile.
- **Zoom**: pinch on the trackpad to magnify the page smoothly, up to 5 times. `Ctrl` with a two-finger scroll or the mouse wheel (not on macOS), or the keyboard, zooms the whole page in Chrome's steps from 25% to 500%. A bubble shows the percentage with buttons to zoom out, in and reset, and a magnifier stays in the address bar until the page is back at 100%.
- **Find in page, reopen closed tab, restore last session.**

## Requirements

- Node.js 20 or newer
- npm

## Getting started

```bash
npm install
npm start      # builds, then launches the app
```

On macOS you can instead double-click `Ambaser.command`, which runs `npm start` (and `npm install` first if needed). A shortcut to it on the Desktop works too.

Other scripts:

```bash
npm run build  # compile TypeScript and copy static pages into dist/
npm test       # build, then run the unit tests in test/
```

## Keyboard shortcuts

On macOS use `Cmd` instead of `Ctrl`.

| Shortcut | Action |
| --- | --- |
| `Ctrl+T` | New tab |
| `Ctrl+W` | Close tab |
| `Ctrl+Shift+T` | Reopen closed tab |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Next / previous tab |
| `Ctrl+N` | New window |
| `Ctrl+Shift+N` | New incognito window |
| `Ctrl+L` | Focus the address bar |
| `Ctrl+1` … `Ctrl+8` / `Ctrl+9` | Go to that tab / the last tab |
| `Ctrl+Alt+Left` / `Right` | Previous / next tab |
| `Ctrl+[` / `Ctrl+]` | Back / forward |
| `Ctrl+Shift+H` | Home |
| `Ctrl+D` | Pin or unpin the page |
| `Ctrl+Shift+R` | Reload without the cache |
| `Ctrl+P` | Print |
| `Ctrl+Shift+W` | Close window |
| `Ctrl+F` | Find in page |
| `Ctrl+K` | Command palette: tabs, commands and history |
| `Ctrl+\` | Split view |
| `Ctrl+Shift+B` | Blur WhatsApp chats and profiles, or show them again |
| `Ctrl+R` | Reload |
| `Ctrl+H` (`Cmd+Y` on macOS) | History |
| `F12` or `Ctrl+Shift+I` | Developer tools for the page |
| `Ctrl+Alt+Shift+I` | Developer tools for the browser UI |
| `Ctrl+Plus` / `Ctrl+-` / `Ctrl+0` | Zoom in / out / reset |
| `Ctrl` + scroll (not on macOS) | Zoom in / out |

## Project layout

```
src/
  main/       Electron main process: windows, tabs, history, downloads, proxy/DNS, permissions
  preload/    The only bridge between the UI and the main process (fixed channels, typed)
  renderer/   Browser chrome UI (tab strip, toolbar, favorites bar, panels)
  shared/     Types and pure logic used by several parts, covered by test/
  profile-picker/   The window that asks for a profile at startup
  mini-player/   The small always-on-top window for audio players, with lyrics
  home/ cert-error/ load-error/   Built-in pages served from the mybrowser:// scheme
assets/       App icon
scripts/      Build helpers
test/         Unit tests (node --test)
mac-local-proxy/   Separate PHP gateway, see below
```

Web pages run sandboxed with context isolation. Only the chrome UI can send commands to the main process, and only `http`, `https`, `about:blank` and the built-in pages may load.

## Data

Pinned sites, the last session, network settings, site permissions and trusted certificate hosts are stored in `browser-data.json` in the app's user data folder. History is stored beside it. Other profiles keep the same files under `Profiles/` in that folder.

## mac-local-proxy

`mac-local-proxy/` is a separate local PHP (8.1+) gateway for approved internal applications. It is not needed to run the browser. See its `composer.json` and `config/` for setup.

## Notes

- Memory use is capped with startup flags in `src/main/main.ts` (JS heap, disk cache). Raise them if a heavy site runs out of memory.
- On macOS, `npm install` and `npm run build` sign the local Electron (`scripts/sign-electron.js`), because macOS refuses notifications from an unsigned app. Site notifications only arrive while the site's tab is still there; Web Push is not supported.
- **DRM (Spotify)**: Ambaser uses castLabs' Electron, which downloads Widevine on the first start (the window waits at most 10 seconds for it). DRM sites also need a production VMP signature. Those are in `vmp/`, and `scripts/install-vmp.js` installs the matching one on `npm install` and `npm run build` (on macOS before code signing). Windows x64 and Apple Silicon Macs are signed. Intel Macs and Windows ARM64 are not: the install prints a warning, and DRM sites may not play there.
- **Changing the Electron version** needs a new signature before release: sign `node_modules/electron/dist` with [castLabs EVS](https://github.com/castlabs/electron-releases/wiki/EVS) (`sign-pkg --streaming`, add `--gz` on a slow connection), then copy the signature to `vmp/`. Windows: `electron.exe.sig` to `<SHA-256 of electron.exe, lowercase>.sig`. macOS: `Electron Framework.sig` (in the framework's `Versions/A/Resources`) to `<version>-darwin-<arm64 or x64>.sig`, for example `45.2.1+wvcus-darwin-arm64.sig`; each CPU type needs its own, and any computer can sign for the others. The current signatures are valid until about July 2030. Never commit the EVS login (`~/.config/evs`).
- On Windows, an update that changes Electron is finished by closing every Ambaser window and running `npm start`.
- **Updating a git checkout of v0.1.30 or older on Windows** can fail with "Your local changes to the following files would be overwritten by merge". Close every Ambaser window (all profiles), then run these once, one at a time, in the Ambaser folder: `git checkout -- dist`, `git pull --ff-only`, `npm start`. The first only puts back built files. Later updates from the app do this themselves.
- The sleep delay is `SLEEP_AFTER_MS` in `src/main/main.ts`.
- Form data typed into a tab that went to sleep is lost.
