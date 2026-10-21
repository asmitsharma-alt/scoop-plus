import { MediaType } from './tmdb';

export type StreamFormat = 'hls' | 'mp4' | 'webm';

export interface PlayableSource {
  url: string;
  type: StreamFormat;
  quality?: string;
  isAuthorized: boolean;
}

export interface MediaTrack {
  kind: 'subtitles' | 'captions';
  label: string;
  srclang: string;
  src: string;
  default?: boolean;
}

export interface PlayableAsset {
  id: string;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  cleanTitle?: string;
  franchiseName?: string;
  franchiseId?: string;
  posterPath?: string | null;
  backdropPath?: string | null;
  sources: PlayableSource[];
  tracks?: MediaTrack[];
  seasonNumber?: number;
  episodeNumber?: number;
  hasFullStream: boolean;
  trailerKey?: string | null;
  licenseNotice?: string;
  fileId?: string;
  hindiAudioFileId?: string;
  hindiAudioUrl?: string;
  audioTracksUrl?: string;
  logoUrl?: string | null;
  logoPath?: string | null;
}

export interface ContinueWatchingItem {
  id: string; // composite key: `${mediaType}_${tmdbId}` or `${mediaType}_${tmdbId}_s${s}_e${e}`
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  currentTime: number;
  duration: number;
  progressPercent: number;
  seasonNumber?: number;
  episodeNumber?: number;
  lastWatchedAt: number;
}

export interface WatchlistItem {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  voteAverage: number;
  releaseDate: string | null;
  overview: string;
  addedAt: number;
  franchiseId?: string;
}

export interface CatalogEpisode {
  id: string;
  title: string;
  cleanTitle: string;
  seasonNumber: number;
  episodeNumber: number;
  filename: string;
  sizeMb: number;
  sizeGb?: number;
  fileId: string;
  streamUrl: string;
  directStreamUrl?: string;
  catalystKey?: string;
  isMovie: boolean;
  posterUrl?: string;
  poster?: string;
  posterPath?: string;
  backdropUrl?: string;
  backdrop?: string;
  backdropPath?: string;
  year?: number;
  overview?: string;
  rating?: number;
  tmdbId?: number;
  hindiAudioFileId?: string;
  logoUrl?: string | null;
  logoPath?: string | null;
}

export interface CatalogSeason {
  id: string;
  name: string;
  seasonNumber: number;
  isMovie?: boolean;
  episodes: CatalogEpisode[];
}

export interface CatalogFranchise {
  id: string;
  name: string;
  mediaType: MediaType;
  tmdbId: number;
  rating: number;
  year: string;
  tagline: string;
  overview: string;
  badge: string;
  accentColor: string;
  posterPath: string;
  backdropPath: string;
  totalEpisodes: number;
  logoUrl?: string;
  seasons: CatalogSeason[];
}

export interface FullCatalog {
  version: string;
  totalFranchises: number;
  totalEpisodes: number;
  generatedAt: string;
  franchises: CatalogFranchise[];
}
