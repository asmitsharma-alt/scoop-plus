import { TmdbMediaItem, TmdbTitleDetails, TmdbSeason, TmdbGenre, MediaType } from '../types/tmdb';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p';

const API_KEY = import.meta.env.VITE_TMDB_API_KEY || 'febd351cb18c057ef65bd6cd832966b6';
const ACCESS_TOKEN = import.meta.env.VITE_TMDB_ACCESS_TOKEN || '';

const memoryCache = new Map<string, { timestamp: number; data: unknown }>();

/**
 * Returns TMDB image URL with fallback sizes
 */
export function getTmdbImageUrl(
  path: string | null | undefined,
  size: 'w300' | 'w500' | 'w780' | 'w1280' | 'original' = 'w500'
): string {
  if (!path) {
    return 'data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22300%22%20height%3D%22450%22%20viewBox%3D%220%200%20300%20450%22%3E%3Crect%20fill%3D%22%23161A24%22%20width%3D%22300%22%20height%3D%22450%22%2F%3E%3Ctext%20fill%3D%22%2364748B%22%20font-family%3D%22sans-serif%22%20font-size%3D%2214%22%20x%3D%2250%25%22%20y%3D%2250%25%22%20text-anchor%3D%22middle%22%3ENo%20Poster%20Available%3C%2Ftext%3E%3C%2Fsvg%3E';
  }
  if (path.startsWith('http')) return path;
  return `${IMAGE_BASE_URL}/${size}${path}`;
}

/**
 * Internal fetch handler with caching and resilient error handling
 */
async function fetchFromTmdb<T>(endpoint: string, ttlMs = 1000 * 60 * 60 * 6): Promise<T | null> {
  const cacheKey = `tmdb_cache_${endpoint}`;

  // 1. Check memory cache
  const memCached = memoryCache.get(cacheKey);
  if (memCached && Date.now() - memCached.timestamp < ttlMs) {
    return memCached.data as T;
  }

  // 2. Check localStorage cache
  try {
    const rawLocal = localStorage.getItem(cacheKey);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal);
      if (Date.now() - parsed.timestamp < ttlMs) {
        memoryCache.set(cacheKey, parsed);
        return parsed.data as T;
      }
    }
  } catch (e) {
    console.warn('TMDB Cache read error:', e);
  }

  // 3. Make live request
  const separator = endpoint.includes('?') ? '&' : '?';
  const url = `${TMDB_BASE_URL}${endpoint}${separator}api_key=${API_KEY}&language=en-US`;

  try {
    const headers: Record<string, string> = {
      'Accept': 'application/json'
    };
    if (ACCESS_TOKEN) {
      headers['Authorization'] = `Bearer ${ACCESS_TOKEN}`;
    }

    const res = await fetch(url, { headers });
    if (!res.ok) {
      console.warn(`TMDB API HTTP ${res.status}: ${res.statusText} for ${endpoint}`);
      return null;
    }

    const data = await res.json();
    const cacheEntry = { timestamp: Date.now(), data };

    memoryCache.set(cacheKey, cacheEntry);
    try {
      localStorage.setItem(cacheKey, JSON.stringify(cacheEntry));
    } catch {
      // Ignore quota storage warnings
    }

    return data as T;
  } catch (err) {
    console.error(`TMDB fetch failed for ${endpoint}:`, err);
    return null;
  }
}

export const TmdbService = {
  /**
   * Get Trending Movies and TV Shows (Week or Day)
   */
  async getTrending(mediaType: 'all' | 'movie' | 'tv' = 'all', timeWindow: 'day' | 'week' = 'week'): Promise<TmdbMediaItem[]> {
    const res = await fetchFromTmdb<{ results: TmdbMediaItem[] }>(`/trending/${mediaType}/${timeWindow}`);
    return res?.results || [];
  },

  /**
   * Get Popular Movies
   */
  async getPopularMovies(page = 1): Promise<TmdbMediaItem[]> {
    const res = await fetchFromTmdb<{ results: TmdbMediaItem[] }>(`/movie/popular?page=${page}`);
    return res?.results?.map(item => ({ ...item, media_type: 'movie' })) || [];
  },

  /**
   * Get Top Rated Movies
   */
  async getTopRatedMovies(page = 1): Promise<TmdbMediaItem[]> {
    const res = await fetchFromTmdb<{ results: TmdbMediaItem[] }>(`/movie/top_rated?page=${page}`);
    return res?.results?.map(item => ({ ...item, media_type: 'movie' })) || [];
  },

  /**
   * Get Upcoming Movies
   */
  async getUpcomingMovies(page = 1): Promise<TmdbMediaItem[]> {
    const res = await fetchFromTmdb<{ results: TmdbMediaItem[] }>(`/movie/upcoming?page=${page}`);
    return res?.results?.map(item => ({ ...item, media_type: 'movie' })) || [];
  },

  /**
   * Get Popular TV Shows
   */
  async getPopularTvShows(page = 1): Promise<TmdbMediaItem[]> {
    const res = await fetchFromTmdb<{ results: TmdbMediaItem[] }>(`/tv/popular?page=${page}`);
    return res?.results?.map(item => ({ ...item, media_type: 'tv' })) || [];
  },

  /**
   * Get Top Rated TV Shows
   */
  async getTopRatedTvShows(page = 1): Promise<TmdbMediaItem[]> {
    const res = await fetchFromTmdb<{ results: TmdbMediaItem[] }>(`/tv/top_rated?page=${page}`);
    return res?.results?.map(item => ({ ...item, media_type: 'tv' })) || [];
  },

  /**
   * Discover Titles by Genre
   */
  async getByGenre(mediaType: MediaType, genreId: number, page = 1): Promise<TmdbMediaItem[]> {
    const res = await fetchFromTmdb<{ results: TmdbMediaItem[] }>(
      `/discover/${mediaType}?with_genres=${genreId}&sort_by=popularity.desc&page=${page}`
    );
    return res?.results?.map(item => ({ ...item, media_type: mediaType })) || [];
  },

  /**
   * Search Across Movies and TV
   */
  async searchMulti(query: string, page = 1): Promise<TmdbMediaItem[]> {
    if (!query.trim()) return [];
    const res = await fetchFromTmdb<{ results: TmdbMediaItem[] }>(
      `/search/multi?query=${encodeURIComponent(query)}&page=${page}&include_adult=false`,
      1000 * 60 * 10 // 10 min cache for search
    );
    return res?.results?.filter(item => item.media_type === 'movie' || item.media_type === 'tv') || [];
  },

  /**
   * Get Full Title Details with Cast, Videos & Recommendations
   */
  async getTitleDetails(tmdbId: number, mediaType: MediaType): Promise<TmdbTitleDetails | null> {
    const res = await fetchFromTmdb<TmdbTitleDetails>(
      `/${mediaType}/${tmdbId}?append_to_response=credits,videos,similar,recommendations`,
      1000 * 60 * 60 * 24 // 24 hour cache for details
    );
    if (!res) return null;
    return {
      ...res,
      media_type: mediaType
    };
  },

  /**
   * Get TV Season Details (Episode List)
   */
  async getSeasonDetails(tvId: number, seasonNumber: number): Promise<TmdbSeason | null> {
    return await fetchFromTmdb<TmdbSeason>(
      `/tv/${tvId}/season/${seasonNumber}`,
      1000 * 60 * 60 * 24
    );
  },

  /**
   * Get Available Official Genres
   */
  async getGenres(mediaType: MediaType = 'movie'): Promise<TmdbGenre[]> {
    const res = await fetchFromTmdb<{ genres: TmdbGenre[] }>(`/genre/${mediaType}/list`);
    return res?.genres || [];
  },

  /**
   * Get transparent movie/show title logo from TMDB
   */
  async getTitleLogo(tmdbId: number, mediaType: MediaType = 'movie'): Promise<string | null> {
    return getTitleLogo(tmdbId, mediaType);
  }
};

/**
 * Resolves a transparent PNG title logo from TMDB.
 * Priority: English -> Hindi -> Japanese -> First available.
 */
export async function getTitleLogo(
  tmdbId: number,
  mediaType: MediaType = 'movie'
): Promise<string | null> {
  if (!tmdbId) return null;
  const endpoint = `/${mediaType}/${tmdbId}/images?include_image_language=en,hi,ja,null`;
  const res = await fetchFromTmdb<{ logos?: { file_path: string; iso_639_1: string; width: number }[] }>(
    endpoint,
    1000 * 60 * 60 * 24 * 7 // 7 days cache
  );
  if (!res?.logos || res.logos.length === 0) return null;

  const enLogo = res.logos.find(l => l.iso_639_1 === 'en');
  if (enLogo) return enLogo.file_path;

  const hiLogo = res.logos.find(l => l.iso_639_1 === 'hi');
  if (hiLogo) return hiLogo.file_path;

  const jaLogo = res.logos.find(l => l.iso_639_1 === 'ja');
  if (jaLogo) return jaLogo.file_path;

  return res.logos[0]?.file_path || null;
}

