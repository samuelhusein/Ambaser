"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.pickProfile = pickProfile;
exports.closePicker = closePicker;
exports.focusPicker = focusPicker;
// Asks which profile to use when the app starts, before anything of a profile is loaded.
const electron_1 = require("electron");
const path = __importStar(require("path"));
const profiles_1 = require("./profiles");
const CHOOSE = 'mybrowser://choose-profile/';
let picker = null;
// Resolves when this copy's own profile is chosen. Another profile opens as its own copy and this one
// quits, as it does when the picker is closed. Call closePicker() once a browser window is open.
function pickProfile(title, icon) {
    return new Promise((resolve) => {
        const win = new electron_1.BrowserWindow({
            width: 640,
            height: 560,
            backgroundColor: '#1c1b3c', // the page's own, so no white flash
            // The page runs to the top of the window on macOS and is dragged by its empty parts.
            ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset' } : {}),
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
            if (picker !== win)
                return; // closed by closePicker()
            picker = null;
            electron_1.app.quit(); // macOS would otherwise keep running without a window
        });
        win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
        win.webContents.on('will-navigate', (event, target) => {
            event.preventDefault();
            const id = target.slice(CHOOSE.length);
            if (!target.startsWith(CHOOSE) || !(0, profiles_1.listProfiles)().some((p) => p.id === id))
                return;
            if (id !== (0, profiles_1.currentProfile)().id)
                return (0, profiles_1.openProfile)(id, () => electron_1.app.quit());
            win.hide(); // kept until a browser window is open, or the app would quit for having none
            resolve();
        });
        win.loadFile(path.join(__dirname, '../profile-picker/index.html'), { query: { profiles: JSON.stringify((0, profiles_1.listProfiles)()) } }).catch((err) => {
            console.error(`profile picker: ${err.message}`);
            resolve(); // start with the default profile rather than not at all
        });
    });
}
function closePicker() {
    const win = picker;
    picker = null;
    win?.destroy();
}
// For a second start of the app: true while the picker is up or its profile is still starting.
function focusPicker() {
    if (picker?.isVisible())
        picker.focus();
    return picker !== null;
}
