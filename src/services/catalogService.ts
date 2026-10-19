import rawCatalog from '../data/catalog.json';
import { 
  CatalogFranchise, 
  CatalogSeason, 
  CatalogEpisode, 
  FullCatalog, 
  PlayableAsset 
} from '../types/media';
import { TmdbMediaItem } from '../types/tmdb';

const catalog = rawCatalog as unknown as FullCatalog;
const cfProxy = (import.meta.env?.VITE_CLOUDFLARE_PROXY_URL as string) || 'https://cinestream-proxy.asmit-sharma.workers.dev';
const appsailAudioService = (import.meta.env?.VITE_APPSAIL_AUDIO_URL as string) || 'https://scoop-audio-50046883835.development.catalystappsail.in';


/**
 * High Performance Catalog Service for the 3,557 JSON Video Assets
 */
export class CatalogService {
  /**
   * Get all 6 primary franchises
   */
  static getAllFranchises(): CatalogFranchise[] {
    return catalog.franchises;
  }

  /**
   * Get franchise by ID ('pokemon', 'doraemon', 'shinchan', 'oggy', 'doraemon_movies', 'chhotabheem')
   */
  static getFranchiseById(id: string): CatalogFranchise | undefined {
    return catalog.franchises.find(f => f.id === id);
  }

  /**
   * Get franchise by TMDB ID
   */
  static getFranchiseByTmdbId(tmdbId: number): CatalogFranchise | undefined {
    return catalog.franchises.find(f => f.tmdbId === tmdbId);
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
   * Build direct playable asset with Google Drive stream URL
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

    const isDirectStream = Boolean(
      episode.streamUrl && 
      !episode.streamUrl.includes('drive.usercontent.google.com') &&
      !episode.streamUrl.includes('drive.google.com')
    );

    const directGdriveUrl = episode.streamUrl || (
      episode.fileId 
        ? `https://drive.usercontent.google.com/download?id=${episode.fileId}&export=download&confirm=t` 
        : ''
    );

    const cloudflareUrl = episode.fileId 
      ? `${cfProxy}/stream?id=${episode.fileId}` 
      : directGdriveUrl;

    const sources = [];
    if (isDirectStream && episode.streamUrl) {
      sources.push({
        url: episode.streamUrl,
        type: 'mp4' as const,
        quality: episode.sizeMb ? `High-Speed Stream (${episode.sizeMb}MB)` : 'High-Speed Stream (1080p)',
        isAuthorized: true
      });
    }

    if (cloudflareUrl && (!isDirectStream || cloudflareUrl !== episode.streamUrl)) {
      sources.push({
        url: cloudflareUrl,
        type: 'mp4' as const,
        quality: episode.sizeMb ? `High-Speed Stream (${episode.sizeMb}MB)` : 'High-Speed Stream (1080p)',
        isAuthorized: true
      });
    }

    if (directGdriveUrl && !isDirectStream && directGdriveUrl !== cloudflareUrl) {
      sources.push({
        url: directGdriveUrl,
        type: 'mp4' as const,
        quality: 'Direct Google Drive Origin',
        isAuthorized: true
      });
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

    // Multi-track movies (Doraemon Movies 01-34 where Track 0 is Japanese EAC3 and Track 1 is Hindi)
    const isMultiAudioDoraemonMovie = Boolean(
      franchise.id === 'doraemon_movies' && 
      episode.fileId && 
      !episode.title.startsWith('00.') && // 00. 2112 The Birth is single track Hindi
      !episode.title.startsWith('41.') && // 41. Little Star Wars 2021 is single track Hindi
      !episode.title.startsWith('42.') && // 42. Sky Utopia is single track Hindi
      !episode.title.startsWith('43.') && // 43. Earth Symphony is single track Hindi
      !episode.title.includes('Stand By Me') // Stand by Me movies are single track Hindi
    );

    // Prefer direct Cloudflare CDN stream for pre-extracted Hindi audio (supports HTTP byte ranges and sub-200ms loading)
    const hindiAudioUrl = episode.hindiAudioFileId
      ? `${cfProxy}/stream?id=${episode.hindiAudioFileId}`
      : isMultiAudioDoraemonMovie
        ? `${appsailAudioService}/stream-audio?id=${episode.fileId}&track=1`
        : undefined;

    const audioTracksUrl = isMultiAudioDoraemonMovie
      ? `${appsailAudioService}/tracks?id=${episode.fileId}`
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
      hasFullStream: Boolean(cloudflareUrl || directGdriveUrl),
      fileId: episode.fileId,
      hindiAudioFileId: episode.hindiAudioFileId,
      hindiAudioUrl,
      audioTracksUrl,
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
   * High speed search across all 3,557 video assets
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

    for (const franchise of catalog.franchises) {
      const franchiseMatches = tokens.every(t => 
        franchise.name.toLowerCase().includes(t) || 
        franchise.id.toLowerCase().includes(t)
      );

      for (const season of franchise.seasons) {
        for (const ep of season.episodes) {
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

    return {
      doraemonMovies: doraemonMovies?.seasons[0]?.episodes || [],
      shinchanMovies: shinchanMovies?.seasons[0]?.episodes || [],
      pokemonSeason1: pokemon?.seasons.find(s => s.seasonNumber === 1)?.episodes || [],
      pokemonSeason2: pokemon?.seasons.find(s => s.seasonNumber === 2)?.episodes || [],
      pokemonSeason3: pokemon?.seasons.find(s => s.seasonNumber === 3)?.episodes || [],
      shinchanSeason1: shinchan?.seasons.find(s => s.seasonNumber === 1)?.episodes || [],
      oggySeason1: oggy?.seasons.find(s => s.seasonNumber === 1)?.episodes || [],
      bheemMovies: chhotaBheem?.seasons.find(s => s.isMovie || s.name.includes('Movies'))?.episodes || [],
      bheemTv: chhotaBheem?.seasons.find(s => !s.isMovie && !s.name.includes('Movies'))?.episodes || [],
      doraemonSeason1: doraemonTv?.seasons.find(s => s.seasonNumber === 1)?.episodes || []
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
      franchise: catalog.franchises[0],
      episode: catalog.franchises[0].seasons[0].episodes[0]
    };
  }
}
