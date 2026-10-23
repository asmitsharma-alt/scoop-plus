/**
 * IndexedDB Codec & Audio Track Metadata Cache
 * 
 * Persists detected audio track codecs (e.g. AAC vs Dolby AC-3 / E-AC-3)
 * per Google Drive fileId / stream URL so that repeat playback starts with zero
 * probe latency and skips unnecessary WebAssembly / mediabunny overhead for AAC media.
 */

export interface CachedCodecInfo {
  hasDolby: boolean;
  tracks: Array<{
    index: number;
    label: string;
    language: string;
    codec: string;
    channels: number;
    sampleRate: number;
  }>;
}

const DB_NAME = 'cinestream_codec_cache';
const STORE_NAME = 'codecs';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB not supported'));
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });

  return dbPromise;
}

export async function getCachedCodecInfo(fileId: string): Promise<CachedCodecInfo | null> {
  if (!fileId) return null;
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(fileId);
      req.onsuccess = () => resolve((req.result as CachedCodecInfo) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setCachedCodecInfo(fileId: string, info: CachedCodecInfo): Promise<void> {
  if (!fileId) return;
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(info, fileId);
  } catch (err) {
    console.warn('[CodecCache] Failed to store codec in IndexedDB:', err);
  }
}
