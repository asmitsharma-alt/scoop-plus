import { PlayableAsset } from '../types/media';
import { MediaType } from '../types/tmdb';
import { CatalogService } from '../services/catalogService';

/**
 * Resolves a playable asset for any title or episode.
 * Exclusively indexes and streams the 3,557 video assets provided in the JSON files.
 */
export function getPlayableAssetForTitle(
  tmdbId: number,
  mediaType: MediaType,
  titleName: string,
  trailerKey?: string | null,
  seasonNumber: number = 1,
  episodeNumber: number = 1,
  franchiseId?: string
): PlayableAsset {
  // 1. Try resolving through franchiseId or tmdbId
  let franchise = franchiseId ? CatalogService.getFranchiseById(franchiseId) : undefined;
  if (!franchise) {
    franchise = CatalogService.getFranchiseByTmdbId(tmdbId);
  }

  // 2. Fallback matching by title keywords
  if (!franchise) {
    const lower = titleName.toLowerCase();
    if (lower.includes('pokemon') || lower.includes('pokémon')) {
      franchise = CatalogService.getFranchiseById('pokemon');
    } else if (lower.includes('doraemon') && (lower.includes('movie') || lower.includes('stand by me'))) {
      franchise = CatalogService.getFranchiseById('doraemon_movies');
    } else if (lower.includes('doraemon')) {
      franchise = CatalogService.getFranchiseById('doraemon');
    } else if (lower.includes('shinchan') || lower.includes('shin-chan') || lower.includes('crayon')) {
      if (lower.includes('movie') || mediaType === 'movie') {
        franchise = CatalogService.getFranchiseById('shinchan_movies') || CatalogService.getFranchiseById('shinchan');
      } else {
        franchise = CatalogService.getFranchiseById('shinchan');
      }
    } else if (lower.includes('oggy')) {
      franchise = CatalogService.getFranchiseById('oggy');
    } else if (lower.includes('bheem')) {
      franchise = CatalogService.getFranchiseById('chhotabheem');
    }
  }

  if (franchise) {
    const asset = CatalogService.getPlayableAsset(franchise.id, seasonNumber, episodeNumber);
    if (asset) {
      asset.trailerKey = trailerKey || null;
      return asset;
    }
  }

  // Fallback safe asset
  return {
    id: `asset_${mediaType}_${tmdbId}_s${seasonNumber}_e${episodeNumber}`,
    tmdbId,
    mediaType,
    title: titleName,
    hasFullStream: false,
    trailerKey: trailerKey || null,
    licenseNotice: 'Media stream not found in the verified JSON catalog.',
    sources: []
  };
}
