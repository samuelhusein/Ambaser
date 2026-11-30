// Asks which profile to use when the app starts, before anything of a profile is loaded.
import { app, BrowserWindow } from 'electron';
import * as path from 'path';
import { currentProfile, listProfiles, openProfile } from './profiles';

const CHOOSE = 'mybrowser://choose-profile/';
let picker: BrowserWindow | null = null;

// Resolves when this copy's own profile is chosen. Another profile opens as its own copy and this one
// quits, as it does when the picker is closed. Call closePicker() once a browser window is open.
export function pickProfile(title: string, icon: string): Promise<void> {
  return new Promise((resolve) => {
    const win = new BrowserWindow({
      width: 640,
      height: 560,
      backgroundColor: '#1c1b3c', // the page's own, so no white flash
      // The page runs to the top of the window on macOS and is dragged by its empty parts.
      ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset' as const } : {}),
      title,
      icon,
      autoHideMenuBar: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      show: false,
      webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true },
    });
    picker = win;
    win.once('ready-to-show', () => win.show());
    win.on('closed', () => {
      if (picker !== win) return; // closed by closePicker()
      picker = null;
      app.quit(); // macOS would otherwise keep running without a window
    });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (event, target) => {
      event.preventDefault();
      const id = target.slice(CHOOSE.length);
      if (!target.startsWith(CHOOSE) || !listProfiles().some((p) => p.id === id)) return;
      if (id !== currentProfile().id) return openProfile(id, () => app.quit());
      win.hide(); // kept until a browser window is open, or the app would quit for having none
      resolve();
    });
    win.loadFile(path.join(__dirname, '../profile-picker/index.html'), { query: { profiles: JSON.stringify(listProfiles()) } }).catch((err: Error) => {
      console.error(`profile picker: ${err.message}`);
      resolve(); // start with the default profile rather than not at all
    });
  });
}

export function closePicker(): void {
  const win = picker;
  picker = null;
  win?.destroy();
}

// For a second start of the app: true while the picker is up or its profile is still starting.
export function focusPicker(): boolean {
  if (picker?.isVisible()) picker.focus();
  return picker !== null;
}
