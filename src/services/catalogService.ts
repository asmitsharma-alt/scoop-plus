import rawCatalog from '../data/catalog.json';
import { 
  CatalogFranchise, 
  CatalogSeason, 
  CatalogEpisode, 
  FullCatalog, 
  PlayableAsset,
  PlayableSource
} from '../types/media';
import { TmdbMediaItem } from '../types/tmdb';
import { CatalogCache } from './catalogCache';

/**
 * Backend Proxy URL (Cloudflare Worker)
 */
export const SERVER_PROXY_URL = 
  (import.meta.env?.VITE_SERVER_PROXY_URL as string) ||
  (import.meta.env?.VITE_CLOUDFLARE_PROXY_URL as string) || 
  'https://cinestream-proxy.asmit-sharma.workers.dev';

// In-memory catalog state (initialized synchronously with raw bundled JSON for 0ms cold boot)
let activeCatalog: FullCatalog = rawCatalog as unknown as FullCatalog;

// Event listeners for reactive state updates across Compose/React UI
type CatalogListener = (catalog: FullCatalog) => void;
const listeners: Set<CatalogListener> = new Set();
let isSyncing = false;
let isInitialized = false;

interface RemoteShowSummary {
  id: string;
  title: string;
  description?: string;
  banner?: string;
  seasons: { name: string; episode_count: number }[];
}

interface RemoteEpisodeItem {
  id?: string;
  title: string;
  filename?: string;
  episode_number?: number;
  movie_number?: number;
  key?: string;
  stream_url?: string;
  size_mb?: string;
}

interface RemoteShowDetails {
  id: string;
  title: string;
  description?: string;
  banner?: string;
  poster?: string;
  rating?: number;
  year?: string;
  seasons?: Record<string, RemoteEpisodeItem[]>;
  error?: string;
}

/**
 * High Performance Catalog Service for the 3,600+ Video Assets
 * Features Stale-While-Revalidate (SWR) auto-updating & Catalyst AppSail proxy streaming.
 */
export class CatalogService {
  /**
   * Subscribe to catalog changes. Returns an unsubscribe cleanup function.
   */
  static subscribe(listener: CatalogListener): () => void {
    listeners.add(listener);
    // Immediately emit current catalog
    listener(activeCatalog);
    return () => {
      listeners.delete(listener);
    };
  }

  private static notifyListeners(): void {
    for (const listener of listeners) {
      try {
        listener(activeCatalog);
      } catch (err) {
        console.error('CatalogService listener error:', err);
      }
    }
  }

  /**
   * Get the current active catalog snapshot
   */
  static getCurrentCatalog(): FullCatalog {
    return activeCatalog;
  }

  /**
   * Check whether a background sync is currently running
   */
  static isSyncingCatalog(): boolean {
    return isSyncing;
  }

  /**
   * Initialize Catalog Service:
   * 1. 0ms Cold Boot: Instantly available via bundled JSON.
   * 2. Hydrate from IndexedDB if a cached version exists.
   * 3. SWR: Perform lightweight background check against /api/catalog/version.
   * 4. Attach window focus / visibility change listeners for automatic re-checks.
   */
  static async init(): Promise<void> {
    if (isInitialized) return;
    isInitialized = true;

    // 1. Hydrate from IndexedDB cache ONLY if cache is newer or has more content than bundled rawCatalog
    try {
      const cached = await CatalogCache.getCachedCatalog();
      const bundled = rawCatalog as unknown as FullCatalog;

      const bundledEpisodes = bundled.totalEpisodes || 0;
      const cachedEpisodes = cached?.totalEpisodes || 0;
      const bundledFranchises = bundled.franchises?.length || 0;
      const cachedFranchises = cached?.franchises?.length || 0;

      const cachedDoraemon = cached?.franchises?.find(f => f.id === 'doraemon_movies');
      const cachedHasFallbackPoster = cachedDoraemon?.seasons?.[0]?.episodes?.[0]?.posterPath === '/9ZN1P32SHviL3SV51qLivxycvcx.jpg';

      const isBundledNewer = !cached || 
        bundledEpisodes > cachedEpisodes || 
        bundledFranchises > cachedFranchises || 
        (bundled.version && cached.version && bundled.version !== cached.version) ||
        (bundled.generatedAt && cached.generatedAt && new Date(bundled.generatedAt).getTime() > new Date(cached.generatedAt).getTime()) ||
        Boolean(cachedHasFallbackPoster);

      if (isBundledNewer) {
        console.log(`[AutoCatalog] Bundled catalog (v${bundled.version}, ${bundledEpisodes} episodes, ${bundledFranchises} franchises) is newer than cache. Upgrading IndexedDB...`);
        activeCatalog = bundled;
        await CatalogCache.setCachedCatalog(bundled);
        CatalogCache.setLocalCatalogVersion(bundled.version);
        this.notifyListeners();
      } else if (cached && cached.franchises && cached.franchises.length > 0) {
        activeCatalog = cached;
        this.notifyListeners();
        console.log(`[AutoCatalog] Hydrated from IndexedDB cache (v${cached.version || 'unknown'}) with ${cached.totalEpisodes} episodes.`);
      }
    } catch (err) {
      console.warn('[AutoCatalog] Error hydrating cached catalog:', err);
    }

    // 2. Attach lifecycle listeners for automatic revalidation
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', () => {
        this.checkAndUpdateCatalog(false);
      });

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          this.checkAndUpdateCatalog(false);
        }
      });
    }

    // 3. Trigger initial SWR check
    this.checkAndUpdateCatalog(false);
  }

  /**
   * Stale-While-Revalidate (SWR) check and update
   * @param force If true, bypasses version check and forces re-download
   */
  static async checkAndUpdateCatalog(force: boolean = false): Promise<boolean> {
    if (isSyncing) return false;
    isSyncing = true;

    try {
      const localVersion = CatalogCache.getLocalCatalogVersion() || activeCatalog.version || '';
      console.log(`[AutoCatalog] Checking remote catalog version (local: ${localVersion}, force: ${force})...`);

      // 1. Lightweight remote version check (~100 bytes)
      const versionRes = await fetch(`${SERVER_PROXY_URL}/api/catalog/version`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });

      if (!versionRes.ok) {
        console.warn(`[AutoCatalog] Version check failed with HTTP ${versionRes.status}`);
        return false;
      }

      const versionData = await versionRes.json();
      const remoteVersion = String(versionData.version || '');

      // 2. If identical version and not forced, 0 network bandwidth & 0 CPU wasted
      if (!force && localVersion && remoteVersion === localVersion) {
        console.log(`[AutoCatalog] Remote version (${remoteVersion}) matches local. 0 bytes downloaded.`);
        CatalogCache.setCatalogLastSync(Date.now());
        return false;
      }

      console.log(`[AutoCatalog] Version changed (${localVersion} -> ${remoteVersion}). Fetching full catalog...`);

      // 3. Fetch summary catalog with ETag header
      const cachedEtag = CatalogCache.getCatalogEtag() || (localVersion ? `cat-${localVersion}` : undefined);
      const catalogHeaders: HeadersInit = { Accept: 'application/json' };
      if (cachedEtag && !force) {
        catalogHeaders['If-None-Match'] = cachedEtag;
      }

      const catalogRes = await fetch(`${SERVER_PROXY_URL}/api/catalog`, {
        headers: catalogHeaders
      });

      if (catalogRes.status === 304) {
        console.log('[AutoCatalog] Server returned 304 Not Modified. Catalog unchanged.');
        CatalogCache.setLocalCatalogVersion(remoteVersion);
        CatalogCache.setCatalogLastSync(Date.now());
        return false;
      }

      if (!catalogRes.ok) {
        console.warn(`[AutoCatalog] Catalog fetch failed with HTTP ${catalogRes.status}`);
        return false;
      }

      const newEtag = catalogRes.headers.get('etag') || undefined;
      const catalogData = await catalogRes.json();
      const remoteShows: RemoteShowSummary[] = catalogData.shows || [];

      // 4. Concurrently fetch full episode details for all shows
      const showFetchPromises = remoteShows.map(async (show) => {
        try {
          const detailRes = await fetch(`${SERVER_PROXY_URL}/api/show/${encodeURIComponent(show.id)}`);
          if (!detailRes.ok) return null;
          const detail: RemoteShowDetails = await detailRes.json();
          if (detail.error || !detail.seasons) return null;
          return detail;
        } catch (err) {
          console.warn(`[AutoCatalog] Failed to fetch details for show ${show.id}:`, err);
          return null;
        }
      });

      const showDetailsResults = await Promise.all(showFetchPromises);
      const validShowDetails = showDetailsResults.filter((d): d is RemoteShowDetails => d !== null);

      // 5. Merge server shows into existing catalog while preserving rich metadata (posters, TMDB, colors)
      const franchiseMap: Record<string, string> = {
        'doraemon-movies': 'doraemon_movies',
        'doraemon': 'doraemon',
        'shinchan': 'shinchan',
        'pokemon': 'pokemon',
        'oggy': 'oggy',
        'chhota-bheem': 'chhotabheem',
        'luckyman': 'luckyman',
        'adventure-time': 'adventure_time',
        'haddi-mera-buddy': 'haddi_mera_buddy'
      };

      const updatedFranchises = [...activeCatalog.franchises];

      for (const showDetail of validShowDetails) {
        const targetFranchiseId = franchiseMap[showDetail.id] || showDetail.id.replace(/-/g, '_');

        // Never overwrite pristine local Archive.org franchises (Doraemon Movies & Adventure Time)
        if (targetFranchiseId === 'doraemon_movies' || targetFranchiseId === 'adventure_time') {
          continue;
        }

        let existingFranchise = updatedFranchises.find(f => f.id === targetFranchiseId || f.id === showDetail.id);

        if (!existingFranchise) {
          // Create new franchise entry
          existingFranchise = {
            id: targetFranchiseId,
            name: showDetail.title,
            mediaType: showDetail.id.includes('movie') ? 'movie' : 'tv',
            tmdbId: 90000 + updatedFranchises.length,
            rating: showDetail.rating || 8.0,
            year: showDetail.year || '2024',
            tagline: showDetail.description?.slice(0, 100) || '',
            overview: showDetail.description || '',
            badge: 'HD STREAM',
            accentColor: '#CCFF00',
            posterPath: showDetail.poster || showDetail.banner || '',
            backdropPath: showDetail.banner || '',
            totalEpisodes: 0,
            seasons: []
          };
          updatedFranchises.push(existingFranchise);
        }

        // Build updated seasons for this franchise
        const seasonEntries = Object.entries(showDetail.seasons || {});
        const newSeasons: CatalogSeason[] = [];

        seasonEntries.forEach(([seasonName, epList], sIdx) => {
          const seasonNumMatch = seasonName.match(/\d+/);
          const seasonNum = seasonNumMatch ? parseInt(seasonNumMatch[0], 10) : (sIdx + 1);
          const seasonId = `${existingFranchise!.id}_s${seasonNum}`;

          // Find existing season to preserve any existing artwork or clean titles
          const existingSeason = existingFranchise!.seasons.find(s => s.seasonNumber === seasonNum || s.name === seasonName);

          const episodes: CatalogEpisode[] = epList.map((remoteEp, epIdx) => {
            const epNum = remoteEp.episode_number || (epIdx + 1);
            const epId = remoteEp.id || `${existingFranchise!.id}_s${seasonNum}_e${epNum}`;

            // Normalize Stream URL through Catalyst AppSail proxy
            const normalizedStreamUrl = remoteEp.key
              ? `${SERVER_PROXY_URL}/api/stream?key=${encodeURIComponent(remoteEp.key)}`
              : (remoteEp.stream_url || '');

            const existingEp = existingSeason?.episodes.find(e => 
              e.id === epId || 
              (e.filename && remoteEp.filename && e.filename === remoteEp.filename) ||
              e.episodeNumber === epNum
            );

            return {
              id: existingEp?.id || epId,
              title: remoteEp.title || existingEp?.title || `Episode ${epNum}`,
              cleanTitle: existingEp?.cleanTitle || remoteEp.title.replace(/raretoonsindia|amzn|web|hindi/gi, '').trim(),
              seasonNumber: seasonNum,
              episodeNumber: epNum,
              filename: remoteEp.filename || existingEp?.filename || '',
              sizeMb: remoteEp.size_mb ? parseFloat(remoteEp.size_mb) : (existingEp?.sizeMb || 0),
              fileId: existingEp?.fileId || '',
              streamUrl: normalizedStreamUrl || existingEp?.streamUrl || '',
              directStreamUrl: normalizedStreamUrl || existingEp?.directStreamUrl,
              catalystKey: remoteEp.key || existingEp?.catalystKey,
              isMovie: existingFranchise!.mediaType === 'movie' || remoteEp.movie_number != null || Boolean(existingEp?.isMovie),
              posterUrl: existingEp?.posterUrl || existingEp?.poster || existingFranchise!.posterPath,
              backdropUrl: existingEp?.backdropUrl || existingEp?.backdrop || existingFranchise!.backdropPath,
              hindiAudioFileId: existingEp?.hindiAudioFileId,
              logoUrl: existingEp?.logoUrl || existingFranchise!.logoUrl,
              logoPath: existingEp?.logoPath
            };
          });

          newSeasons.push({
            id: seasonId,
            name: seasonName,
            seasonNumber: seasonNum,
            isMovie: existingFranchise!.mediaType === 'movie',
            episodes
          });
        });

        // Update franchise seasons & total episodes
        if (newSeasons.length > 0) {
          existingFranchise.seasons = newSeasons;
          existingFranchise.totalEpisodes = newSeasons.reduce((sum, s) => sum + s.episodes.length, 0);
        }
      }

      // Calculate total counts
      const totalFranchises = updatedFranchises.length;
      const totalEpisodes = updatedFranchises.reduce((sum, f) => sum + f.totalEpisodes, 0);

      const newCatalog: FullCatalog = {
        version: remoteVersion,
        totalFranchises,
        totalEpisodes,
        generatedAt: new Date().toISOString(),
        franchises: updatedFranchises
      };

      // 6. Persist to cache & update in-memory state
      activeCatalog = newCatalog;
      await CatalogCache.setCachedCatalog(newCatalog);
      CatalogCache.setLocalCatalogVersion(remoteVersion);
      CatalogCache.setCatalogLastSync(Date.now());
      CatalogCache.setCatalogEtag(newEtag || null);

      // 7. Notify reactive listeners and emit event for UI toasts
      this.notifyListeners();

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('catalog-updated', {
          detail: {
            version: remoteVersion,
            totalEpisodes,
            showsCount: validShowDetails.length
          }
        }));
      }

      console.log(`[AutoCatalog] Successfully synced catalog to v${remoteVersion} (${totalEpisodes} total episodes).`);
      return true;
    } catch (err) {
      console.error('[AutoCatalog] Error during catalog auto-sync:', err);
      return false;
    } finally {
      isSyncing = false;
    }
  }

  /**
   * Validates whether an episode has a real, working playable stream source
   */
  static isEpisodePlayable(ep: CatalogEpisode): boolean {
    if (!ep) return false;
    const fid = ep.fileId;
    if (fid && !fid.startsWith('local-') && fid.length >= 15) return true;
    if (ep.catalystKey && ep.catalystKey.trim().length > 0) return true;
    if (ep.streamUrl && !ep.streamUrl.includes('local-') && ep.streamUrl.startsWith('http')) return true;
    if (ep.directStreamUrl && !ep.directStreamUrl.includes('local-') && ep.directStreamUrl.startsWith('http')) return true;
    return false;
  }

  /**
   * Get all verified playable franchises
   */
  static getAllFranchises(): CatalogFranchise[] {
    return activeCatalog.franchises
      .filter(f => f.id !== 'cinema')
      .map(f => {
        const playableSeasons = f.seasons
          .map(s => ({
            ...s,
            episodes: s.episodes.filter(ep => this.isEpisodePlayable(ep))
          }))
          .filter(s => s.episodes.length > 0);

        const totalPlayable = playableSeasons.reduce((acc, s) => acc + s.episodes.length, 0);

        return {
          ...f,
          seasons: playableSeasons,
          totalEpisodes: totalPlayable
        };
      })
      .filter(f => f.totalEpisodes > 0);
  }

  /**
   * Get franchise by ID ('pokemon', 'doraemon', 'shinchan', 'oggy', 'doraemon_movies', 'chhotabheem', 'shinchan_movies')
   */
  static getFranchiseById(id: string): CatalogFranchise | undefined {
    return this.getAllFranchises().find(f => f.id === id);
  }

  /**
   * Get franchise by TMDB ID
   */
  static getFranchiseByTmdbId(tmdbId: number): CatalogFranchise | undefined {
    return this.getAllFranchises().find(f => f.tmdbId === tmdbId);
  }

  /**
   * Get specific season
   */
  static getSeason(franchiseId: string, seasonNumber: number): CatalogSeason | undefined {
    const franchise = this.getFranchiseById(franchiseId);
    if (!franchise) return undefined;
    return franchise.seasons.find(s => s.seasonNumber === seasonNumber) || franchise.seasons[0];
  }

  /**
   * Get specific episode
   */
  static getEpisode(
    franchiseId: string, 
    seasonNumber: number, 
    episodeNumber: number
  ): CatalogEpisode | undefined {
    const season = this.getSeason(franchiseId, seasonNumber);
    if (!season) return undefined;
    return season.episodes.find(e => e.episodeNumber === episodeNumber);
  }

  /**
   * Resolves the next consecutive episode in the franchise
   */
  static getNextEpisode(
    franchiseId: string,
    seasonNumber: number,
    episodeNumber: number,
    currentEpisodeId?: string
  ): { franchise: CatalogFranchise; season: CatalogSeason; episode: CatalogEpisode } | null {
    const franchise = this.getFranchiseById(franchiseId);
    if (!franchise) return null;

    let currentSeasonIdx = -1;
    let currentEpIdx = -1;

    // 1. Precise lookup by unique episodeId if provided
    if (currentEpisodeId) {
      for (let sIdx = 0; sIdx < franchise.seasons.length; sIdx++) {
        const s = franchise.seasons[sIdx];
        const eIdx = s.episodes.findIndex(e => e.id === currentEpisodeId);
        if (eIdx !== -1) {
          currentSeasonIdx = sIdx;
          currentEpIdx = eIdx;
          break;
        }
      }
    }

    // 2. Fallback to seasonNumber & episodeNumber
    if (currentSeasonIdx === -1) {
      currentSeasonIdx = franchise.seasons.findIndex(s => s.seasonNumber === seasonNumber);
      if (currentSeasonIdx === -1) return null;
      const currentSeason = franchise.seasons[currentSeasonIdx];
      currentEpIdx = currentSeason.episodes.findIndex(e => e.episodeNumber === episodeNumber);
    }

    if (currentSeasonIdx === -1 || currentEpIdx === -1) return null;

    const currentSeason = franchise.seasons[currentSeasonIdx];

    // If next episode in same season
    if (currentEpIdx < currentSeason.episodes.length - 1) {
      return {
        franchise,
        season: currentSeason,
        episode: currentSeason.episodes[currentEpIdx + 1]
      };
    }

    // Otherwise next season's first episode
    if (currentSeasonIdx < franchise.seasons.length - 1) {
      const nextSeason = franchise.seasons[currentSeasonIdx + 1];
      if (nextSeason.episodes.length > 0) {
        return {
          franchise,
          season: nextSeason,
          episode: nextSeason.episodes[0]
        };
      }
    }

    return null;
  }

  /**
   * Resolves the previous consecutive episode in the franchise
   */
  static getPreviousEpisode(
    franchiseId: string,
    seasonNumber: number,
    episodeNumber: number,
    currentEpisodeId?: string
  ): { franchise: CatalogFranchise; season: CatalogSeason; episode: CatalogEpisode } | null {
    const franchise = this.getFranchiseById(franchiseId);
    if (!franchise) return null;

    let currentSeasonIdx = -1;
    let currentEpIdx = -1;

    // 1. Precise lookup by unique episodeId if provided
    if (currentEpisodeId) {
      for (let sIdx = 0; sIdx < franchise.seasons.length; sIdx++) {
        const s = franchise.seasons[sIdx];
        const eIdx = s.episodes.findIndex(e => e.id === currentEpisodeId);
        if (eIdx !== -1) {
          currentSeasonIdx = sIdx;
          currentEpIdx = eIdx;
          break;
        }
      }
    }

    // 2. Fallback to seasonNumber & episodeNumber
    if (currentSeasonIdx === -1) {
      currentSeasonIdx = franchise.seasons.findIndex(s => s.seasonNumber === seasonNumber);
      if (currentSeasonIdx === -1) return null;
      const currentSeason = franchise.seasons[currentSeasonIdx];
      currentEpIdx = currentSeason.episodes.findIndex(e => e.episodeNumber === episodeNumber);
    }

    if (currentSeasonIdx === -1 || currentEpIdx === -1) return null;

    const currentSeason = franchise.seasons[currentSeasonIdx];

    // If previous episode in same season
    if (currentEpIdx > 0) {
      return {
        franchise,
        season: currentSeason,
        episode: currentSeason.episodes[currentEpIdx - 1]
      };
    }

    // Otherwise previous season's last episode
    if (currentSeasonIdx > 0) {
      const prevSeason = franchise.seasons[currentSeasonIdx - 1];
      if (prevSeason.episodes.length > 0) {
        return {
          franchise,
          season: prevSeason,
          episode: prevSeason.episodes[prevSeason.episodes.length - 1]
        };
      }
    }

    return null;
  }

  /**
   * Build direct playable asset with Zoho Catalyst AppSail proxy streaming & Google Drive fallbacks
   */
  static getPlayableAsset(
    franchiseId: string,
    seasonNumber: number = 1,
    episodeNumber: number = 1,
    episodeId?: string
  ): PlayableAsset | null {
    const franchise = this.getFranchiseById(franchiseId);
    if (!franchise) return null;

    let targetSeason = franchise.seasons.find(s => s.seasonNumber === seasonNumber);
    if (!targetSeason && franchise.seasons.length > 0) {
      targetSeason = franchise.seasons[0];
    }
    if (!targetSeason || targetSeason.episodes.length === 0) return null;

    let episode: CatalogEpisode | undefined;

    // 1. Precise lookup by episodeId if provided
    if (episodeId) {
      episode = targetSeason.episodes.find(e => e.id === episodeId);
      if (!episode) {
        for (const s of franchise.seasons) {
          const found = s.episodes.find(e => e.id === episodeId);
          if (found) {
            episode = found;
            targetSeason = s;
            break;
          }
        }
      }
    }

    // 2. Fallback to episodeNumber
    if (!episode) {
      episode = targetSeason.episodes.find(e => e.episodeNumber === episodeNumber);
    }

    if (!episode) {
      episode = targetSeason.episodes[0];
    }

    // Resolve High-Speed Stream URL via Cloudflare Worker Proxy
    let primaryStreamUrl = '';
    if (episode.fileId) {
      primaryStreamUrl = `${SERVER_PROXY_URL}/stream?id=${episode.fileId}`;
    } else if (episode.catalystKey) {
      primaryStreamUrl = `${SERVER_PROXY_URL}/api/stream?key=${encodeURIComponent(episode.catalystKey)}`;
    } else if (episode.streamUrl && !episode.streamUrl.includes('drive.google.com') && !episode.streamUrl.includes('drive.usercontent')) {
      primaryStreamUrl = episode.streamUrl;
    }

    const directGdriveUrl = episode.fileId 
      ? `https://drive.usercontent.google.com/download?id=${episode.fileId}&export=download&confirm=t` 
      : (episode.streamUrl && (episode.streamUrl.includes('drive.google.com') || episode.streamUrl.includes('drive.usercontent')) ? episode.streamUrl : '');

    const sources: PlayableSource[] = [];

    // 1. Primary Cloudflare Worker Proxy Stream (Supports HTTP 206 Partial Content, CORS *, 0ms buffer)
    if (primaryStreamUrl) {
      sources.push({
        url: primaryStreamUrl,
        type: 'mp4' as const,
        quality: episode.sizeMb ? `High-Speed Stream (${episode.sizeMb}MB)` : 'High-Speed Stream (1080p)',
        isAuthorized: true
      });
    }

    // 2. Fallback: Direct Google Drive Origin
    if (directGdriveUrl && directGdriveUrl !== primaryStreamUrl) {
      sources.push({
        url: directGdriveUrl,
        type: 'mp4' as const,
        quality: 'Direct Origin (Fallback)',
        isAuthorized: true
      });
    }

    // 3. Fallback: Archive.org Fast CDN Stream
    if (
      episode.directStreamUrl && 
      episode.directStreamUrl !== primaryStreamUrl &&
      episode.directStreamUrl.startsWith('http') && 
      !episode.directStreamUrl.includes('cinestream-proxy') && 
      !episode.directStreamUrl.includes('drive.google.com')
    ) {
      sources.push({
        url: episode.directStreamUrl,
        type: 'mp4' as const,
        quality: 'Archive.org Fast CDN (Fallback)',
        isAuthorized: true
      });
    }

    // Do not return unplayable assets
    if (sources.length === 0) {
      return null;
    }

    const isMovie = Boolean(
      episode.isMovie || 
      franchise.mediaType === 'movie' || 
      franchise.id === 'doraemon_movies' ||
      franchise.id === 'shinchan_movies'
    );

    const epTitle = episode.cleanTitle || episode.title;
    const resolvedTitle = isMovie 
      ? epTitle
      : epTitle.toLowerCase().startsWith(franchise.name.toLowerCase())
        ? epTitle
        : `${franchise.name}: ${epTitle}`;

    // Separate audio track stream URL via Catalyst proxy
    const hindiAudioUrl = episode.hindiAudioFileId
      ? `${SERVER_PROXY_URL}/stream?id=${episode.hindiAudioFileId}`
      : undefined;

    return {
      id: episode.id,
      tmdbId: episode.tmdbId || franchise.tmdbId,
      mediaType: isMovie ? 'movie' : franchise.mediaType,
      franchiseId: franchise.id,
      franchiseName: franchise.name,
      title: resolvedTitle,
      cleanTitle: episode.cleanTitle || episode.title,
      posterPath: episode.posterPath || episode.posterUrl || episode.poster || franchise.posterPath,
      backdropPath: episode.backdropPath || episode.backdropUrl || episode.backdrop || franchise.backdropPath,
      seasonNumber: episode.seasonNumber,
      episodeNumber: episode.episodeNumber,
      hasFullStream: sources.length > 0,
      fileId: episode.fileId,
      hindiAudioFileId: episode.hindiAudioFileId,
      hindiAudioUrl,
      logoUrl: episode.logoUrl || episode.logoPath || franchise.logoUrl || undefined,
      logoPath: episode.logoPath || undefined,
      sources
    };
  }

  /**
   * Convert Catalog Franchise to TMDB Media Item for UI compatibility
   */
  static franchiseToTmdbItem(franchise: CatalogFranchise): TmdbMediaItem {
    return {
      id: franchise.tmdbId,
      title: franchise.mediaType === 'movie' ? franchise.name : undefined,
      name: franchise.mediaType === 'tv' ? franchise.name : undefined,
      overview: franchise.overview,
      poster_path: franchise.posterPath,
      backdrop_path: franchise.backdropPath,
      vote_average: franchise.rating,
      vote_count: 1500,
      popularity: 95.5,
      media_type: franchise.mediaType,
      first_air_date: franchise.mediaType === 'tv' ? `${franchise.year}-01-01` : undefined,
      release_date: franchise.mediaType === 'movie' ? `${franchise.year}-01-01` : undefined
    };
  }

  /**
   * High speed search across all video assets
   */
  static search(query: string, limit = 50): {
    franchise: CatalogFranchise;
    season: CatalogSeason;
    episode: CatalogEpisode;
  }[] {
    const cleanQ = query.trim().toLowerCase();
    if (!cleanQ) return [];

    const results: {
      franchise: CatalogFranchise;
      season: CatalogSeason;
      episode: CatalogEpisode;
    }[] = [];

    // Check query tokens
    const tokens = cleanQ.split(/\s+/).filter(Boolean);

    for (const franchise of this.getAllFranchises()) {
      const franchiseMatches = tokens.every(t => 
        franchise.name.toLowerCase().includes(t) || 
        franchise.id.toLowerCase().includes(t)
      );

      for (const season of franchise.seasons) {
        for (const ep of season.episodes) {
          if (!this.isEpisodePlayable(ep)) continue;
          const epSearchText = `${franchise.name} ${season.name} ${ep.title} ${ep.cleanTitle} ${ep.filename}`.toLowerCase();
          
          const isMatch = franchiseMatches || tokens.every(t => epSearchText.includes(t));

          if (isMatch) {
            results.push({ franchise, season, episode: ep });
            if (results.length >= limit) return results;
          }
        }
      }
    }

    return results;
  }

  /**
   * Curated Content Rails from JSON assets
   */
  static getCuratedRails() {
    const doraemonMovies = this.getFranchiseById('doraemon_movies');
    const shinchanMovies = this.getFranchiseById('shinchan_movies');
    const pokemon = this.getFranchiseById('pokemon');
    const shinchan = this.getFranchiseById('shinchan');
    const oggy = this.getFranchiseById('oggy');
    const chhotaBheem = this.getFranchiseById('chhotabheem');
    const doraemonTv = this.getFranchiseById('doraemon');
    const ben10 = this.getFranchiseById('ben10');
    const luckyman = this.getFranchiseById('luckyman');
    const adventureTime = this.getFranchiseById('adventure_time');
    const haddiMeraBuddy = this.getFranchiseById('haddi_mera_buddy');

    return {
      doraemonMovies: doraemonMovies?.seasons.flatMap(s => s.episodes) || [],
      shinchanMovies: shinchanMovies?.seasons[0]?.episodes || [],
      pokemonSeason1: pokemon?.seasons.find(s => s.seasonNumber === 1)?.episodes || [],
      pokemonSeason2: pokemon?.seasons.find(s => s.seasonNumber === 2)?.episodes || [],
      pokemonSeason3: pokemon?.seasons.find(s => s.seasonNumber === 3)?.episodes || [],
      shinchanSeason1: shinchan?.seasons.find(s => s.seasonNumber === 1)?.episodes || [],
      oggySeason1: oggy?.seasons.find(s => s.seasonNumber === 1)?.episodes || [],
      bheemMovies: chhotaBheem?.seasons.find(s => s.isMovie || s.name.includes('Movies'))?.episodes || [],
      bheemTv: chhotaBheem?.seasons.find(s => !s.isMovie && !s.name.includes('Movies'))?.episodes || [],
      doraemonSeason1: doraemonTv?.seasons.find(s => s.seasonNumber === 1)?.episodes || [],
      ben10Season1: ben10?.seasons.find(s => s.seasonNumber === 1)?.episodes || [],
      luckymanSeason1: luckyman?.seasons.find(s => s.seasonNumber === 1)?.episodes || [],
      adventureTimeSeason1: adventureTime?.seasons.find(s => s.seasonNumber === 1)?.episodes || [],
      haddiMeraBuddySeason1: haddiMeraBuddy?.seasons.find(s => s.seasonNumber === 1)?.episodes || []
    };
  }

  /**
   * Hero Featured Title
   */
  static getFeaturedHero(): {
    franchise: CatalogFranchise;
    episode: CatalogEpisode;
  } {
    const doraemon = this.getFranchiseById('doraemon');
    if (doraemon && doraemon.seasons[0]?.episodes[0]) {
      return {
        franchise: doraemon,
        episode: doraemon.seasons[0].episodes[0]
      };
    }
    return {
      franchise: activeCatalog.franchises[0],
      episode: activeCatalog.franchises[0].seasons[0].episodes[0]
    };
  }
}
