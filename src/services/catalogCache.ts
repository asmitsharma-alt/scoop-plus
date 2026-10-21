import { FullCatalog } from '../types/media';

const DB_NAME = 'cinestream_catalog_db';
const DB_VERSION = 1;
const STORE_NAME = 'catalog_store';
const KEY_FULL_CATALOG = 'full_catalog';

const STORAGE_KEY_VERSION = 'cinestream_catalog_version';
const STORAGE_KEY_LAST_SYNC = 'cinestream_catalog_last_sync';
const STORAGE_KEY_ETAG = 'cinestream_catalog_etag';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB is not available in this environment'));
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open catalog database'));
  });
}

/**
 * High-performance, robust IndexedDB cache for the 3,600+ title video catalog.
 * Avoids browser localStorage 5MB quota restrictions.
 */
export const CatalogCache = {
  /**
   * Retrieve cached catalog from IndexedDB
   */
  async getCachedCatalog(): Promise<FullCatalog | null> {
    try {
      const db = await openDatabase();
      return new Promise<FullCatalog | null>((resolve) => {
        try {
          const transaction = db.transaction([STORE_NAME], 'readonly');
          const store = transaction.objectStore(STORE_NAME);
          const request = store.get(KEY_FULL_CATALOG);

          request.onsuccess = () => {
            resolve(request.result ? (request.result as FullCatalog) : null);
          };
          request.onerror = () => {
            console.warn('CatalogCache: Error reading from IndexedDB:', request.error);
            resolve(null);
          };
        } catch (txErr) {
          console.warn('CatalogCache: Transaction error:', txErr);
          resolve(null);
        }
      });
    } catch (err) {
      console.warn('CatalogCache: getCachedCatalog unavailable:', err);
      return null;
    }
  },

  /**
   * Persist full catalog into IndexedDB
   */
  async setCachedCatalog(catalog: FullCatalog): Promise<void> {
    try {
      const db = await openDatabase();
      return new Promise<void>((resolve, reject) => {
        try {
          const transaction = db.transaction([STORE_NAME], 'readwrite');
          const store = transaction.objectStore(STORE_NAME);
          const request = store.put(catalog, KEY_FULL_CATALOG);

          request.onsuccess = () => resolve();
          request.onerror = () => {
            console.error('CatalogCache: Error writing to IndexedDB:', request.error);
            reject(request.error);
          };
        } catch (txErr) {
          reject(txErr);
        }
      });
    } catch (err) {
      console.warn('CatalogCache: setCachedCatalog failed:', err);
    }
  },

  /**
   * Delete catalog from IndexedDB
   */
  async clearCachedCatalog(): Promise<void> {
    try {
      const db = await openDatabase();
      return new Promise<void>((resolve) => {
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.delete(KEY_FULL_CATALOG);
        request.onsuccess = () => resolve();
        request.onerror = () => resolve();
      });
    } catch {
      // Ignored
    }
  },

  /**
   * Version & Sync metadata stored in localStorage for fast synchronous checks
   */
  getLocalCatalogVersion(): string {
    try {
      return localStorage.getItem(STORAGE_KEY_VERSION) || '';
    } catch {
      return '';
    }
  },

  setLocalCatalogVersion(version: string): void {
    try {
      localStorage.setItem(STORAGE_KEY_VERSION, version);
    } catch {
      // Ignored
    }
  },

  getCatalogLastSync(): number {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_LAST_SYNC);
      return raw ? parseInt(raw, 10) : 0;
    } catch {
      return 0;
    }
  },

  setCatalogLastSync(timestamp: number): void {
    try {
      localStorage.setItem(STORAGE_KEY_LAST_SYNC, String(timestamp));
    } catch {
      // Ignored
    }
  },

  getCatalogEtag(): string | null {
    try {
      return localStorage.getItem(STORAGE_KEY_ETAG);
    } catch {
      return null;
    }
  },

  setCatalogEtag(etag: string | null): void {
    try {
      if (etag) {
        localStorage.setItem(STORAGE_KEY_ETAG, etag);
      } else {
        localStorage.removeItem(STORAGE_KEY_ETAG);
      }
    } catch {
      // Ignored
    }
  }
};
