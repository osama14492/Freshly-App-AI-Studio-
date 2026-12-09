export interface SavedCustomRingtone {
  id: string;
  name: string;
  dataUrl: string;
  target: 'promo' | 'order';
  createdAtMs: number;
}

const DB_NAME = 'freshly_ringtones_db';
const DB_VERSION = 1;
const STORE_NAME = 'ringtones';
const LS_FALLBACK_KEY = 'freshly_custom_ringtones_v1';

function openRingtoneDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readLocalFallback(): SavedCustomRingtone[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedCustomRingtone[]) : [];
  } catch {
    return [];
  }
}

function writeLocalFallback(list: SavedCustomRingtone[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const compact = list.slice(0, 4);
    const json = JSON.stringify(compact);
    if (json.length <= 950000) {
      window.localStorage.setItem(LS_FALLBACK_KEY, json);
    }
  } catch {
    // IndexedDB remains primary storage if localStorage is tight
  }
}

export function loadSavedRingtonesSync(): SavedCustomRingtone[] {
  return readLocalFallback();
}

export async function loadSavedRingtones(): Promise<SavedCustomRingtone[]> {
  const idb = await openRingtoneDb();
  if (!idb) {
    return readLocalFallback();
  }
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? (req.result as SavedCustomRingtone[]) : [];
        const sorted = rows
          .filter((r) => r && r.id && r.dataUrl && (r.target === 'promo' || r.target === 'order'))
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        if (sorted.length > 0) {
          writeLocalFallback(sorted);
          resolve(sorted);
        } else {
          resolve(readLocalFallback());
        }
      };
      req.onerror = () => resolve(readLocalFallback());
    } catch {
      resolve(readLocalFallback());
    }
  });
}

export async function saveAllRingtonesToIdb(list: SavedCustomRingtone[]): Promise<void> {
  const clean = list.slice(0, 8);
  writeLocalFallback(clean);
  const idb = await openRingtoneDb();
  if (!idb) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = idb.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      for (const item of clean) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function mergeRingtoneLists(
  primary: SavedCustomRingtone[],
  secondary: SavedCustomRingtone[]
): SavedCustomRingtone[] {
  const bySignature = new Map<string, SavedCustomRingtone>();
  for (const item of [...secondary, ...primary]) {
    if (!item?.id || !item?.dataUrl) continue;
    const sig = `${item.target}:${item.dataUrl}`;
    const existing = bySignature.get(sig);
    if (!existing || (item.createdAtMs || 0) >= (existing.createdAtMs || 0)) {
      bySignature.set(sig, item);
    }
  }
  return Array.from(bySignature.values())
    .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
    .slice(0, 6);
}
