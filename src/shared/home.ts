// What the New Tab page shows. No Electron imports so it can be unit tested.
export interface HomeSettings {
  name: string; // greeted by name; '' for no name
  clock: boolean; // the greeting, the date and the clock
  search: boolean;
  pinned: boolean;
  recent: boolean;
  shortcuts: boolean; // the list of keyboard shortcuts
  recentCount: number; // how many recently visited pages
}

export const RECENT_COUNTS: readonly number[] = [3, 6, 12];
export const DEFAULT_HOME: HomeSettings = { name: '', clock: true, search: true, pinned: true, recent: true, shortcuts: true, recentCount: 6 };

const TOGGLES = ['clock', 'search', 'pinned', 'recent', 'shortcuts'] as const;

// Anything that is not understood falls back to what the page did before it could be set.
export function parseHome(input: unknown): HomeSettings {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const home: HomeSettings = { ...DEFAULT_HOME };
  for (const key of TOGGLES) if (typeof raw[key] === 'boolean') home[key] = raw[key];
  // Shown in the page as plain text; control characters and a long name have no use there.
  if (typeof raw.name === 'string') home.name = raw.name.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 30);
  if (RECENT_COUNTS.includes(raw.recentCount as number)) home.recentCount = raw.recentCount as number;
  return home;
}

// A change asked for by the page: "?clock=0&name=Sam". Only the keys given change.
export function changeHome(current: HomeSettings, query: URLSearchParams): HomeSettings {
  const next: Record<string, unknown> = { ...current };
  for (const key of TOGGLES) if (query.has(key)) next[key] = query.get(key) === '1';
  if (query.has('name')) next.name = query.get('name');
  if (query.has('recentCount')) next.recentCount = Number(query.get('recentCount'));
  return parseHome(next);
}
