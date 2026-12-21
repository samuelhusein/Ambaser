// Pinned sites and the last session's tabs, mirrored to a JSON file in the app's userData folder.
// History lives in history.ts.
import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { parseAppearance } from '../shared/appearance';
import { DEFAULT_HOME, HomeSettings, parseHome } from '../shared/home';
import { DEFAULT_NETWORK, parseNetwork } from '../shared/network';
import type { Appearance, GroupState, MiniAuto, NetworkSettings } from '../shared/types';

export const MINI_AUTO: readonly unknown[] = ['never', 'minimize', 'away'] satisfies MiniAuto[];

export interface SiteEntry {
  url: string;
  title: string;
  favicon: string | null;
  bar?: boolean; // shown in the favorites bar
}

export const BAR_LIMIT = 8;

// A tab as it was when the app last saved its windows.
export interface SavedTab extends SiteEntry {
  groupId?: number | null;
  pinned?: boolean; // a pinned tab, not a pinned site
  active?: boolean;
  window?: number; // which of the saved windows; files from before had only one
}

interface StoreData {
  pinned: SiteEntry[];
  lastSession: SavedTab[];
  lastGroups: GroupState[]; // checked by reviveGroups when used
  network: NetworkSettings;
  appearance: Appearance;
  adblock: boolean;
  home: HomeSettings; // what the New Tab page shows
  lyrics: boolean; // songs may be looked up on lrclib.net; off until the user turns it on
  waBlurChat: boolean; // WhatsApp Web: blur chat cards, messages and the open chat's name
  waBlurProfile: boolean; // WhatsApp Web: blur profile photos and the profile sheet
  waShowNames: boolean; // WhatsApp Web: while chats are blurred, chat and sender names stay readable
  waButton: { right: number; bottom: number } | null; // where the floating privacy button was left; null is the default corner
  permissions: Record<string, boolean>; // "origin kind" -> allowed
  certificates: Record<string, string>; // host -> fingerprint of the bad certificate the user accepted
  miniIsland: boolean; // macOS: the mini player is an island at the top of the screen
  miniGlass: boolean; // the mini player blurs what is behind it; it needs to be allowed to look at the screen, so it is clear until then
  miniLocked: boolean; // the mini player window cannot be dragged
  miniAuto: MiniAuto; // when the mini player opens by itself for a song playing
  miniPlace: { x: number; y: number } | null; // where its controls were left
  miniSize: number; // of the mini player window: 0 large, 1 medium, 2 cover only
  av1Efficient: boolean | null; // this machine decodes AV1 video in hardware; null until checked
}

const barCount = (): number => data.pinned.filter((s) => s.bar).length;

let data: StoreData = { pinned: [], lastSession: [], lastGroups: [], network: DEFAULT_NETWORK, appearance: parseAppearance(null), adblock: true, home: DEFAULT_HOME, lyrics: false, waBlurChat: false, waBlurProfile: false, waShowNames: false, waButton: null, miniIsland: false, miniGlass: true, miniLocked: false, miniAuto: 'away', miniPlace: null, miniSize: 0, permissions: {}, certificates: {}, av1Efficient: null };
const place = (value: any): { x: number; y: number } | null => (Number.isFinite(value?.x) && Number.isFinite(value?.y) ? { x: value.x, y: value.y } : null);
const buttonPlace = (value: any): { right: number; bottom: number } | null => (Number.isFinite(value?.right) && Number.isFinite(value?.bottom) ? { right: value.right, bottom: value.bottom } : null);

const file = (): string => path.join(app.getPath('userData'), 'browser-data.json');

const sites = (list: unknown): SiteEntry[] =>
  Array.isArray(list) ? list.filter((e) => typeof e?.url === 'string' && typeof e?.title === 'string') : [];

const strings = (input: unknown): Record<string, string> =>
  typeof input === 'object' && input !== null ? Object.fromEntries(Object.entries(input).filter(([, v]) => typeof v === 'string')) : {};

const answers = (input: unknown): Record<string, boolean> =>
  typeof input === 'object' && input !== null ? Object.fromEntries(Object.entries(input).filter(([, v]) => typeof v === 'boolean')) : {};

export function loadStore(): void {
  try {
    const parsed = JSON.parse(fs.readFileSync(file(), 'utf8'));
    const network = parseNetwork(parsed?.network);
    data = { pinned: sites(parsed?.pinned), lastSession: sites(parsed?.lastSession), lastGroups: Array.isArray(parsed?.lastGroups) ? parsed.lastGroups : [], network: typeof network === 'string' ? DEFAULT_NETWORK : network, permissions: answers(parsed?.permissions), certificates: strings(parsed?.certificates), appearance: parseAppearance(parsed?.appearance), adblock: parsed?.adblock !== false, home: parseHome(parsed?.home), lyrics: parsed?.lyrics === true, waBlurChat: parsed?.waBlurChat === true, waBlurProfile: parsed?.waBlurProfile === true, waShowNames: parsed?.waShowNames === true, waButton: buttonPlace(parsed?.waButton), miniIsland: parsed?.miniIsland === true, miniGlass: parsed?.miniGlass !== false, miniLocked: parsed?.miniLocked === true, miniAuto: MINI_AUTO.includes(parsed?.miniAuto) ? parsed.miniAuto : 'away', miniPlace: place(parsed?.miniPlace), miniSize: [1, 2].includes(parsed?.miniSize) ? parsed.miniSize : 0, av1Efficient: typeof parsed?.av1Efficient === 'boolean' ? parsed.av1Efficient : null };
    // Favorites saved before the bar had a limit: the first ones are shown.
    let shown = data.pinned.filter((s) => s.bar === true).length;
    for (const site of data.pinned) if (typeof site.bar !== 'boolean') site.bar = shown < BAR_LIMIT && ++shown > 0;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') console.error(`store load: ${(err as Error).message}`);
  }
}

function save(): void {
  try {
    fs.writeFileSync(file(), JSON.stringify(data));
  } catch (err) {
    console.error(`store save: ${(err as Error).message}`);
  }
}

export const store = {
  permission: (key: string): boolean | undefined => (Object.hasOwn(data.permissions, key) ? data.permissions[key] : undefined),
  setPermission(key: string, allowed: boolean): void {
    data.permissions[key] = allowed;
    save();
  },
  certificate: (host: string): string | undefined => (Object.hasOwn(data.certificates, host) ? data.certificates[host] : undefined),
  setCertificate(host: string, fingerprint: string): void {
    data.certificates[host] = fingerprint;
    save();
  },
  clearCertificates(): void {
    data.certificates = {};
    save();
  },
  removePermission(key: string): void {
    delete data.permissions[key];
    save();
  },
  av1Efficient: (): boolean | null => data.av1Efficient,
  setAv1Efficient(efficient: boolean): void {
    if (data.av1Efficient === efficient) return;
    data.av1Efficient = efficient;
    save();
  },
  removeCertificate(host: string): void {
    delete data.certificates[host];
    save();
  },
  clearPermissions(): void {
    data.permissions = {};
    save();
  },
  adblock: (): boolean => data.adblock,
  setAdblock(on: boolean): void {
    data.adblock = on;
    save();
  },
  home: (): HomeSettings => data.home,
  setHome(home: HomeSettings): void {
    data.home = home;
    save();
  },
  lyrics: (): boolean => data.lyrics,
  setLyrics(on: boolean): void {
    data.lyrics = on;
    save();
  },
  waBlurChat: (): boolean => data.waBlurChat,
  setWaBlurChat(on: boolean): void {
    data.waBlurChat = on;
    save();
  },
  waBlurProfile: (): boolean => data.waBlurProfile,
  setWaBlurProfile(on: boolean): void {
    data.waBlurProfile = on;
    save();
  },
  waShowNames: (): boolean => data.waShowNames,
  setWaShowNames(on: boolean): void {
    data.waShowNames = on;
    save();
  },
  waButton: (): { right: number; bottom: number } | null => data.waButton,
  setWaButton(spot: { right: number; bottom: number }): void {
    data.waButton = spot;
    save();
  },
  miniIsland: (): boolean => data.miniIsland,
  setMiniIsland(on: boolean): void {
    data.miniIsland = on;
    save();
  },
  miniGlass: (): boolean => data.miniGlass,
  setMiniGlass(on: boolean): void {
    data.miniGlass = on;
    save();
  },
  miniLocked: (): boolean => data.miniLocked,
  setMiniLocked(on: boolean): void {
    data.miniLocked = on;
    save();
  },
  miniAuto: (): MiniAuto => data.miniAuto,
  setMiniAuto(when: MiniAuto): void {
    data.miniAuto = when;
    save();
  },
  miniPlace: (): { x: number; y: number } | null => data.miniPlace,
  setMiniPlace(spot: { x: number; y: number }): void {
    data.miniPlace = spot;
    save();
  },
  miniSize: (): number => data.miniSize,
  setMiniSize(size: number): void {
    data.miniSize = size;
    save();
  },
  appearance: (): Appearance => data.appearance,
  setAppearance(appearance: Appearance): void {
    data.appearance = appearance;
    save();
  },
  network: (): NetworkSettings => data.network,
  setNetwork(network: NetworkSettings): void {
    data.network = network;
    save();
  },
  pinned: (): SiteEntry[] => data.pinned,
  lastSession: (): SavedTab[] => data.lastSession,
  lastGroups: (): GroupState[] => data.lastGroups,
  isPinned: (url: string): boolean => data.pinned.some((s) => s.url === url),
  togglePin(entry: SiteEntry): void {
    if (store.isPinned(entry.url)) store.unpin(entry.url);
    else {
      data.pinned.push({ ...entry, bar: barCount() < BAR_LIMIT });
      save();
    }
  },
  // Returns false when the bar is full.
  setBar(url: string, on: boolean): boolean {
    const site = data.pinned.find((s) => s.url === url);
    if (!site || (on && !site.bar && barCount() >= BAR_LIMIT)) return false;
    site.bar = on;
    save();
    return true;
  },
  unpin(url: string): void {
    data.pinned = data.pinned.filter((s) => s.url !== url);
    save();
  },
  setLastSession(tabs: SavedTab[], groups: GroupState[]): void {
    data.lastSession = tabs;
    data.lastGroups = groups;
    save();
  },
};
