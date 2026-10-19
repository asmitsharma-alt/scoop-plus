import { ContinueWatchingItem, WatchlistItem } from '../types/media';
import { MediaType } from '../types/tmdb';

const STORAGE_KEYS = {
  WATCHLIST: 'cinestream_watchlist_v2',
  CONTINUE_WATCHING: 'cinestream_continue_watching_v2'
};

/**
 * Versioned LocalStorage service for Continue Watching and Watchlist
 */
export const StorageService = {
  // ─── WATCHLIST ─────────────────────────────────────────────────────────────
  getWatchlist(): WatchlistItem[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.WATCHLIST);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.warn('StorageService: Failed to read watchlist', e);
      return [];
    }
  },

  isInWatchlist(tmdbId: number, mediaType: MediaType): boolean {
    const list = this.getWatchlist();
    return list.some(item => item.tmdbId === tmdbId && item.mediaType === mediaType);
  },

  addToWatchlist(item: WatchlistItem): void {
    try {
      const list = this.getWatchlist();
      if (!list.some(i => i.tmdbId === item.tmdbId && i.mediaType === item.mediaType)) {
        const updated = [item, ...list];
        localStorage.setItem(STORAGE_KEYS.WATCHLIST, JSON.stringify(updated));
      }
    } catch (e) {
      console.warn('StorageService: Failed to add to watchlist', e);
    }
  },

  removeFromWatchlist(tmdbId: number, mediaType: MediaType): void {
    try {
      const list = this.getWatchlist();
      const updated = list.filter(i => !(i.tmdbId === tmdbId && i.mediaType === mediaType));
      localStorage.setItem(STORAGE_KEYS.WATCHLIST, JSON.stringify(updated));
    } catch (e) {
      console.warn('StorageService: Failed to remove from watchlist', e);
    }
  },

  toggleWatchlist(item: WatchlistItem): boolean {
    if (this.isInWatchlist(item.tmdbId, item.mediaType)) {
      this.removeFromWatchlist(item.tmdbId, item.mediaType);
      return false;
    } else {
      this.addToWatchlist(item);
      return true;
    }
  },

  // ─── CONTINUE WATCHING ─────────────────────────────────────────────────────
  getContinueWatchingList(): ContinueWatchingItem[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CONTINUE_WATCHING);
      const list: ContinueWatchingItem[] = data ? JSON.parse(data) : [];
      // Sort most recently watched first
      return list.sort((a, b) => b.lastWatchedAt - a.lastWatchedAt);
    } catch (e) {
      console.warn('StorageService: Failed to read continue watching', e);
      return [];
    }
  },

  getProgress(
    tmdbId: number,
    mediaType: MediaType,
    seasonNumber?: number,
    episodeNumber?: number
  ): ContinueWatchingItem | null {
    const list = this.getContinueWatchingList();
    const id = seasonNumber !== undefined && episodeNumber !== undefined
      ? `${mediaType}_${tmdbId}_s${seasonNumber}_e${episodeNumber}`
      : `${mediaType}_${tmdbId}`;
    return list.find(item => item.id === id) || null;
  },

  saveProgress(item: Omit<ContinueWatchingItem, 'lastWatchedAt'>): void {
    try {
      // Ignore initial accidental opens (< 5 seconds) or fully completed (> 95%)
      if (item.currentTime < 5) return;

      const list = this.getContinueWatchingList();
      const updatedList = list.filter(i => i.id !== item.id);

      // If user finished more than 95%, clear it from continue watching
      if (item.progressPercent < 95) {
        const newItem: ContinueWatchingItem = {
          ...item,
          lastWatchedAt: Date.now()
        };
        // Keep maximum 30 items
        const trimmed = [newItem, ...updatedList].slice(0, 30);
        localStorage.setItem(STORAGE_KEYS.CONTINUE_WATCHING, JSON.stringify(trimmed));
      } else {
        localStorage.setItem(STORAGE_KEYS.CONTINUE_WATCHING, JSON.stringify(updatedList));
      }
    } catch (e) {
      console.warn('StorageService: Failed to save progress', e);
    }
  },

  removeProgress(id: string): void {
    try {
      const list = this.getContinueWatchingList();
      const updated = list.filter(i => i.id !== id);
      localStorage.setItem(STORAGE_KEYS.CONTINUE_WATCHING, JSON.stringify(updated));
    } catch (e) {
      console.warn('StorageService: Failed to remove progress', e);
    }
  }
};
