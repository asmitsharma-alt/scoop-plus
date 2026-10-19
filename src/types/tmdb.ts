export type MediaType = 'movie' | 'tv';

export interface TmdbGenre {
  id: number;
  name: string;
}

export interface TmdbMediaItem {
  id: number;
  title?: string; // Movies
  name?: string;  // TV Shows
  original_title?: string;
  original_name?: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  media_type?: MediaType;
  release_date?: string; // Movies
  first_air_date?: string; // TV Shows
  vote_average: number;
  vote_count: number;
  popularity: number;
  genre_ids?: number[];
  genres?: TmdbGenre[];
  adult?: boolean;
}

export interface TmdbCastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
}

export interface TmdbVideo {
  id: string;
  key: string;
  name: string;
  site: string; // "YouTube"
  type: string; // "Trailer", "Teaser", "Clip"
  official: boolean;
  published_at: string;
}

export interface TmdbEpisode {
  id: number;
  episode_number: number;
  season_number: number;
  name: string;
  overview: string;
  still_path: string | null;
  air_date: string | null;
  vote_average: number;
  runtime?: number;
}

export interface TmdbSeason {
  id: number;
  season_number: number;
  name: string;
  overview: string;
  poster_path: string | null;
  episode_count: number;
  air_date: string | null;
  episodes?: TmdbEpisode[];
}

export interface TmdbTitleDetails extends TmdbMediaItem {
  runtime?: number; // Movies
  episode_run_time?: number[]; // TV
  number_of_seasons?: number; // TV
  number_of_episodes?: number; // TV
  seasons?: TmdbSeason[]; // TV
  tagline?: string;
  status?: string;
  credits?: {
    cast: TmdbCastMember[];
  };
  videos?: {
    results: TmdbVideo[];
  };
  similar?: {
    results: TmdbMediaItem[];
  };
  recommendations?: {
    results: TmdbMediaItem[];
  };
}
